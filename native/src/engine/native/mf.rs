//! Video-Dekodierung ueber Media Foundation: Rahmen als RGB8-Blöcke in eine begrenzte Queue.
//! Liest mit IMFSourceReader, bittet RGB32-Ansicht, mittelt pro Zellblock herab und
//! schiebt Frames per try_send in die Queue (begrenzte Speicher, kein Volldecode).
use std::sync::mpsc::Receiver;
use super::video::Frame;
use windows::core::Interface as _;
use windows::Win32::Media::MediaFoundation::*;

pub fn decode_stream(path: &str, cols: u32, rows: u32) -> Result<Receiver<Frame>, String> {
    if !std::path::Path::new(path).exists() {
        return Err(format!("video fehlt: {path}"));
    }
    let (tx, rx) = std::sync::mpsc::sync_channel(2);
    let owned = path.to_string();
    std::thread::spawn(move || {
        if let Err(e) = run(&owned, cols, rows, tx) {
            eprintln!("mf: {e}");
        }
    });
    Ok(rx)
}

fn downsample(p: &[u8], stride: usize, w: u32, h: u32, rot: u32, cols: u32, rows: u32) -> Frame {
    // MF RGB32 ist BGRA; rot + Pillarbox wie im NV12-Pfad
    let (vw, vh) = if rot == 90 || rot == 270 { (h, w) } else { (w, h) };
    let scale = (cols as f32 / vw as f32).min(rows as f32 / vh as f32);
    let dw = (vw as f32 * scale) as usize;
    let dh = (vh as f32 * scale) as usize;
    let offx = (cols as usize - dw) / 2;
    let offy = (rows as usize - dh) / 2;
    let w = w as usize;
    let h = h as usize;
    let mut rgb = vec![0u8; cols as usize * rows as usize * 3];
    for ry in 0..dh {
        for rx in 0..dw {
            let u = (rx as f32 + 0.5) / dw as f32;
            let v = (ry as f32 + 0.5) / dh as f32;
            let (sx_f, sy_f) = match rot {
                90 => (v, 1.0 - u),
                180 => (1.0 - u, 1.0 - v),
                270 => (1.0 - v, u),
                _ => (u, v),
            };
            let sx = (sx_f * w as f32) as usize;
            let sy = (sy_f * h as f32) as usize;
            let p0 = sy * stride + sx * 4;
            if p0 + 2 >= p.len() {
                continue;
            }
            let c = ((ry + offy) * cols as usize + (rx + offx)) * 3;
            rgb[c] = p[p0 + 2];
            rgb[c + 1] = p[p0 + 1];
            rgb[c + 2] = p[p0];
        }
    }
    Frame { rgb, w: cols, h: rows }
}

fn yuv2rgb(y: u8, u: u8, v: u8) -> (u8, u8, u8) {
    let yy = ((y as f32) - 16.0) / 219.0;
    let uu = ((u as f32) - 128.0) / 224.0;
    let vv = ((v as f32) - 128.0) / 224.0;
    let r = (yy + 1.596 * vv).clamp(0.0, 1.0);
    let g = (yy - 0.392 * uu - 0.813 * vv).clamp(0.0, 1.0);
    let b = (yy + 2.017 * uu).clamp(0.0, 1.0);
    ((r * 255.0) as u8, (g * 255.0) as u8, (b * 255.0) as u8)
}

/// NV12: Y-Ebene (stride pro Zeile) plus interleaved UV; Luminanz kommt direkt aus Y.
/// rot: Anzeige-Drehung des Quellframes (0/90/180/270 Grad, aus MF_MT_VIDEO_ROTATION);
/// das Bild wird zurueckgedreht und schwarz in das Ziel-Raster eingebettet, damit
/// Hochkantvideos aufrecht und ungestreckt bleiben.
fn nv12_downsample(p: &[u8], w: u32, h: u32, stride: usize, rot: u32, cols: u32, rows: u32) -> Frame {
    let (vw, vh) = if rot == 90 || rot == 270 { (h, w) } else { (w, h) };
    let scale = (cols as f32 / vw as f32).min(rows as f32 / vh as f32);
    let dw = (vw as f32 * scale) as usize;
    let dh = (vh as f32 * scale) as usize;
    let offx = (cols as usize - dw) / 2;
    let offy = (rows as usize - dh) / 2;
    let w = w as usize;
    let h = h as usize;
    let mut rgb = vec![0u8; cols as usize * rows as usize * 3];
    let uv_base = stride * h;
    for ry in 0..dh {
        for rx in 0..dw {
            let u = (rx as f32 + 0.5) / dw as f32;
            let v = (ry as f32 + 0.5) / dh as f32;
            let (sx_f, sy_f) = match rot {
                90 => (v, 1.0 - u),
                180 => (1.0 - u, 1.0 - v),
                270 => (1.0 - v, u),
                _ => (u, v),
            };
            let sx = ((sx_f * w as f32) as usize).clamp(2, w.saturating_sub(3));
            let sy = ((sy_f * h as f32) as usize).clamp(2, h.saturating_sub(3));
            let i = sy * stride + sx;
            if i >= p.len() {
                continue;
            }
            let y = p[i];
            let uv = uv_base + (sy / 2) * stride + (sx / 2) * 2;
            let (mut uu, mut vv) = if uv + 1 < p.len() { (p[uv], p[uv + 1]) } else { (128u8, 128u8) };
            if uu < 16 && vv < 16 { uu = 128; vv = 128; }   // ungueltige Chroma (Decoderrand) neutral
            let (r, g, b) = yuv2rgb(y, uu, vv);
            let c = ((ry + offy) * cols as usize + (rx + offx)) * 3;
            rgb[c] = r;
            rgb[c + 1] = g;
            rgb[c + 2] = b;
        }
    }
    Frame { rgb, w: cols, h: rows }
}

fn rd32(p: &[u8], o: usize) -> i32 { i32::from_be_bytes([p[o], p[o + 1], p[o + 2], p[o + 3]]) }

/// Liest die Anzeige-Rotation (0/90/180/270 Grad) aus der MP4-tkhd-Matrix des Videotracks;
/// 0, wenn nicht findbar (kein MP4 oder ohne Drehung).
fn mp4_rotation(path: &str) -> u32 {
    let Ok(data) = std::fs::read(path) else { return 0 };
    let deg = std::cell::Cell::new(0i64);
    fn walk(data: &[u8], start: usize, end: usize, in_trak: bool, in_mdia: bool, deg: &std::cell::Cell<i64>, has_video: &std::cell::Cell<bool>) {
        let mut o = start;
        while o + 8 <= end {
            let size = u32::from_be_bytes([data[o], data[o + 1], data[o + 2], data[o + 3]]) as usize;
            let kind = [data[o + 4], data[o + 5], data[o + 6], data[o + 7]];
            if size < 8 || o + size > end { break; }
            match kind {
                k if k == *b"moov" => walk(data, o + 8, o + size, false, false, deg, has_video),
                k if k == *b"trak" => walk(data, o + 8, o + size, true, false, deg, has_video),
                k if k == *b"mdia" => walk(data, o + 8, o + size, in_trak, true, deg, has_video),
                k if k == *b"hdlr" && in_mdia => { if o + 16 <= end && data[o + 12..o + 16] == *b"vide" { has_video.set(true); } }
                k if k == *b"tkhd" && in_trak => {
                    let v = data[o + 8];
                    let m = o + 8 + 4 + if v == 1 { 32 } else { 20 } + 16;   // Matrix liegt vor width/height
                    if m + 32 <= o + size {
                        let (a, b) = (rd32(data, m), rd32(data, m + 4));
                        if std::env::var("MF_DEBUG").is_ok() { eprintln!("mf tkhd matrix a={} b={}", a as f64 / 65536.0, b as f64 / 65536.0); }
                        if a != 0 || b != 0 {
                            let ang = (b as f64).atan2(a as f64).to_degrees();
                            let norm = ((ang.round() as i64) % 360 + 360) % 360;
                            deg.set([0, 90, 180, 270].iter().min_by_key(|&&d| (d as i64 - norm).abs()).copied().unwrap_or(0));
                        }
                    }
                }
                _ => {}
            }
            o += size;
        }
    }
    let has_video = std::cell::Cell::new(false);
    walk(&data, 0, data.len(), false, false, &deg, &has_video);
    if has_video.get() { deg.get() as u32 } else { 0 }
}

fn run(path: &str, cols: u32, rows: u32, tx: std::sync::mpsc::SyncSender<Frame>) -> Result<(), String> {
    unsafe {
        MFStartup(0x0002_0070, 0).map_err(|e| e.to_string())?;   // MF_VERSION: falsche Version = kaputter Decoder-Modus
        let url = format!("file:///{}", path.replace('\\', "/"));
        let hs = windows::core::HSTRING::from(url.clone());
        // DXVA aus: der Hardware-Pfad liefert auf manchen Treibern Zeilengrus
        let mut attrs: Option<IMFAttributes> = None;
        MFCreateAttributes(&mut attrs, 0).map_err(|e| e.to_string())?;
        let attrs = attrs.ok_or("keine MF-Attribute")?;
        attrs.SetUINT32(&MF_SOURCE_READER_DISABLE_DXVA, 1).map_err(|e| e.to_string())?;
        let reader: IMFSourceReader = MFCreateSourceReaderFromURL(&hs, &attrs).map_err(|e| e.to_string())?;
        // natives Format holen, Typ klonen und auf RGB32 umstellen, damit der Reader dekodiert
        let mt = reader
            .GetCurrentMediaType(MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32)
            .map_err(|e| e.to_string())?;
        mt.GetGUID(&MF_MT_SUBTYPE).map_err(|e| e.to_string())?;
        let size = mt.GetUINT64(&MF_MT_FRAME_SIZE).map_err(|e| e.to_string())?;
        let fw = (size & 0xffff_ffff) as u32;
        let fh = ((size >> 32) & 0xffff_ffff) as u32;
        let out = MFCreateMediaType().map_err(|e| e.to_string())?;
        out.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video).map_err(|e| e.to_string())?;
        out.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_NV12).map_err(|e| e.to_string())?;
        out.SetUINT64(&MF_MT_FRAME_SIZE, size).map_err(|e| e.to_string())?;
        reader
            .SetCurrentMediaType(MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32, None, &out)
            .map_err(|e| e.to_string())?;
        // Ausgehandelten Typ zuruecklesen: MF richtet den Stride selbst aus (aus der
        // Bufferlaenge abgeleitet scheitert an Foßpolster und verschert Y-Zeilen und UV-Ebene).
        let cur_mt = reader
            .GetCurrentMediaType(MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32)
            .map_err(|e| e.to_string())?;
        let size = cur_mt.GetUINT64(&MF_MT_FRAME_SIZE).map_err(|e| e.to_string())?;
        let fw = ((size >> 32) & 0xffff_ffff) as u32;   // Breite im hohen DWORD
        let fh = (size & 0xffff_ffff) as u32;
        let stride = cur_mt.GetUINT32(&MF_MT_DEFAULT_STRIDE).map(|v| v as usize).unwrap_or(fw as usize).max(fw as usize);
        // Anzeige-Drehung: MP4-tkhd-Matrix, sonst MF-Attribut (Hochkantvideos sind im
        // Container oft quer gespeichert)
        let rot = if path.to_lowercase().ends_with(".mp4") || path.to_lowercase().ends_with(".mov") { mp4_rotation(path) } else { 0 };
        let rot = if rot != 0 { rot } else { mt.GetUINT32(&MF_MT_VIDEO_ROTATION).unwrap_or(0).min(270) };
        let dbg = std::env::var("MF_DEBUG").is_ok();
        if dbg {
            let src_sub = mt.GetGUID(&MF_MT_SUBTYPE).unwrap_or_default();
            let out_sub = cur_mt.GetGUID(&MF_MT_SUBTYPE).unwrap_or_default();
            eprintln!("mf subtype: {src_sub:?} -> {out_sub:?}");
            eprintln!("mf: {fw}x{fh} stride {stride} rot {rot}");
        }
        loop {
            let mut actual = 0u32;
            let mut sflags = 0u32;
            let mut sample: Option<IMFSample> = None;
            let mut stamp = 0i64;
            reader
                .ReadSample(
                    MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32,
                    0,
                    Some(&mut actual),
                    Some(&mut sflags),
                    Some(&mut stamp),
                    Some(&mut sample),
                )
                .map_err(|e| e.to_string())?;
            let Some(sample) = sample else { break };
            // 2D-Lock mit echtem Pitch: ConvertToContiguousBuffer liefert auf manchen
            // Decodern zeilenverschnittene Kopien (hier beobachtet), Lock2D die sauberen Daten
            let buf: IMFMediaBuffer = sample.GetBufferByIndex(0).map_err(|e| e.to_string())?;
            let b2 = buf.cast::<IMF2DBuffer>().ok();
            let mut locked2d = None;
            if let Some(b2) = b2.as_ref() {
                let mut pd: *mut u8 = std::ptr::null_mut();
                let mut pitch: i32 = 0;
                if b2.Lock2D(&mut pd, &mut pitch).is_ok() {
                    locked2d = Some((b2, pd, pitch as usize));
                }
            }
            let pixels: Vec<u8> = if let Some((b2, pd, pitch)) = locked2d.as_ref() {
                unsafe {
                    let rows_total = fh as usize * 3 / 2;
                    let mut v = vec![0u8; rows_total * stride];
                    for y in 0..rows_total {
                        let src = std::slice::from_raw_parts(pd.add(y * pitch), fw as usize);
                        v[y * stride..y * stride + fw as usize].copy_from_slice(src);
                    }
                    v
                }
            } else {
                let mut ptr: *mut u8 = std::ptr::null_mut();
                let mut max = 0u32;
                let mut cur = 0u32;
                buf.Lock(&mut ptr, Some(&mut max), Some(&mut cur)).map_err(|e| e.to_string())?;
                let v = std::slice::from_raw_parts(ptr, cur as usize).to_vec();
                let _ = buf.Unlock();
                v
            };
            if let Some((b2, _, _)) = locked2d.as_ref() {
                let _ = b2.Unlock2D();
            }
            let f = nv12_downsample(&pixels, fw, fh, stride, rot, cols, rows);
            let _ = tx.send(f);
        }
        let _ = MFShutdown();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore]
    fn dump_edit_frame() {
        let path = std::env::var("MF_DUMP_PATH").unwrap_or_else(|_| "C:\\Users\\youra\\Downloads\\edit.mp4".into());
        let rx = decode_stream(&path, 320, 180).unwrap();
        let f = rx.recv().unwrap();
        image::save_buffer("edit-frame.png", &f.rgb, f.w, f.h, image::ColorType::Rgb8).unwrap();
    }

    fn le32(v: u32) -> [u8; 4] { v.to_le_bytes() }
    fn chunk(id: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut v = id.to_vec();
        v.extend(le32(data.len() as u32));
        v.extend(data);
        if data.len() % 2 == 1 { v.push(0); }
        v
    }
    /// Minimaler unkomprimierter AVI (BI_RGB, bottom-up) mit vier Vollfarb-Frames
    fn synthetic_avi(colors: &[[u8; 3]]) -> Vec<u8> {
        let (w, h) = (64u32, 48u32);
        let fs = (w * h * 3) as usize;
        let frame = |c: [u8; 3]| (0..h as usize).flat_map(|_| (0..w as usize).flat_map(move |x| [c[2], c[1], c[0]])).collect::<Vec<u8>>();
        let mut movi = b"movi".to_vec();
        let mut idx: Vec<u8> = vec![];
        let mut off = 4u32;
        for c in colors {
            let f = frame(*c);
            movi.extend(chunk(b"00dc", &f));
            idx.extend(b"00dc".iter().copied()); idx.extend(le32(0x10)); idx.extend(le32(off)); idx.extend(le32(fs as u32));
            off += 8 + fs as u32;
        }
        let avih: Vec<u8> = [
            le32(400000), le32(fs as u32 * 12), le32(0), le32(0x10), le32(colors.len() as u32), le32(0), le32(1), le32(fs as u32), le32(w), le32(h), le32(0), le32(0), le32(0), le32(0),
        ].concat();
        let mut strh: Vec<u8> = vec![];
        strh.extend(*b"vids"); strh.extend(0u32.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(0u16.to_le_bytes()); strh.extend(0u16.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(1u32.to_le_bytes()); strh.extend(3u32.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(le32(colors.len() as u32)); strh.extend(le32(fs as u32)); strh.extend(0xFFFFFFFFu32.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(0u32.to_le_bytes()); strh.extend(0u32.to_le_bytes());
        let mut strf: Vec<u8> = vec![];
        strf.extend(le32(40)); strf.extend(le32(w)); strf.extend(le32(h)); strf.extend(1u16.to_le_bytes()); strf.extend(24u16.to_le_bytes()); strf.extend(le32(0)); strf.extend(le32(fs as u32)); strf.extend(le32(0)); strf.extend(le32(0)); strf.extend(le32(0)); strf.extend(le32(0));
        let strl = chunk(b"LIST", &[b"strl".as_slice(), chunk(b"strh", &strh).as_slice(), chunk(b"strf", &strf).as_slice()].concat());
        let hdrl = chunk(b"LIST", &[b"hdrl".as_slice(), chunk(b"avih", &avih).as_slice(), strl.as_slice()].concat());
        let movi_list = chunk(b"LIST", &[b"movi".as_slice(), movi.as_slice()].concat());
        let mut riff = b"AVI ".to_vec();
        riff.extend(hdrl); riff.extend(movi_list); riff.extend(chunk(b"idx1", &idx));
        [b"RIFF".as_slice(), le32(4 + riff.len() as u32).as_slice(), riff.as_slice()].concat()
    }

    #[test]
    #[ignore]
    fn decodes_solid_colors() {
        let dir = std::env::temp_dir().join("al-avi-test.avi");
        std::fs::write(&dir, synthetic_avi(&[[255, 0, 0], [0, 255, 0], [0, 0, 255], [128, 128, 128]])).unwrap();
        let rx = decode_stream(dir.to_str().unwrap(), 16, 12).unwrap();
        let expect = [[255u8, 0, 0], [0, 255, 0], [0, 0, 255], [128, 128, 128]];
        for c in expect {
            let f = rx.recv().unwrap();
            let (mut r, mut g, mut b, mut n) = (0u32, 0u32, 0u32, 0u32);
            for i in 0..(f.w * f.h) as usize { r += f.rgb[i * 3] as u32; g += f.rgb[i * 3 + 1] as u32; b += f.rgb[i * 3 + 2] as u32; n += 1; }
            let (r, g, b) = (r / n, g / n, b / n);
            println!("farbe {c:?}: rgb {r} {g} {b}");
            assert!((r as i32 - c[0] as i32).abs() < 40, "rot {r} vs {}", c[0]);
            assert!((g as i32 - c[1] as i32).abs() < 40, "gruen {g} vs {}", c[1]);
            assert!((b as i32 - c[2] as i32).abs() < 40, "blau {b} vs {}", c[2]);
        }
    }

    #[test]
    fn missing_file_is_an_error() {
        let e = decode_stream("irgendwas-gibt-es-nicht.mp4", 4, 4).unwrap_err();
        assert!(e.contains("video fehlt"), "{e}");
    }

    #[test]
    fn downsample_mittels_blockweise() {
        let w = 4u32;
        let h = 4u32;
        let mut px = vec![0u8; 4 * 4 * 4];
        for i in [0usize, 1, 4, 5] {
            px[i * 4] = 255;
            px[i * 4 + 1] = 255;
            px[i * 4 + 2] = 255;
        }
        let f = downsample(&px, 16, w, h, 0, 2, 2);
        assert_eq!(f.w, 2);
        assert_eq!(f.h, 2);
        // links oben weiss, rest schwarz
        assert_eq!(&f.rgb[0..3], &[255, 255, 255]);
        assert_eq!(&f.rgb[3..6], &[0, 0, 0]);
    }
}