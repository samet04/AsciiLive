//! Native Wallpaper: Video zu ASCII als erstes natives Wallpaper.
//! Entkoppelt Dekodierung (mf) von Zeichnen (render): hier lebt nur der Takt.
use super::mf;
use super::video::{frame_to_grid, Frame};
use super::Grid;
use std::sync::mpsc::{self, Receiver};

pub trait Native: Send {
    fn id(&self) -> &str;
    fn resize(&mut self, w: u32, h: u32, dpr: f64);
    fn tick(&mut self, dt: f64, paused: bool);
    fn grid(&self) -> &Grid;
    fn grid_mut(&mut self) -> &mut Grid;
    fn frames(&self) -> usize;
}

pub const FPS: f64 = 24.0;

pub struct VideoAscii {
    video: String,
    grid: Grid,
    rx: Receiver<Frame>,
    acc: f64,
    frames: usize,
}

pub fn cell_for(w: u32, h: u32, dpr: f64) -> (u32, u32, u32) {
    let cell = (8.0 * dpr).max(4.0) as u32;
    ((w / cell).max(1), (h / cell).max(1), cell)
}

impl VideoAscii {
    pub fn new(video: &str, w: u32, h: u32, dpr: f64) -> Result<VideoAscii, String> {
        let (cols, rows, _) = cell_for(w, h, dpr);
        let rx = mf::decode_stream(video, cols, rows)?;
        Ok(VideoAscii { video: video.to_string(), grid: Grid::new(cols, rows), rx, acc: 0.0, frames: 0 })
    }

    fn restart(&mut self) {
        if let Ok(rx) = mf::decode_stream(&self.video, self.grid.cols, self.grid.rows) {
            self.rx = rx;
        }
    }
}

impl Native for VideoAscii {
    fn id(&self) -> &str {
        "video"
    }
    fn resize(&mut self, w: u32, h: u32, dpr: f64) {
        let (cols, rows, _) = cell_for(w, h, dpr);
        self.grid.resize(cols, rows);
        self.restart();
    }
    fn tick(&mut self, dt: f64, paused: bool) {
        if paused {
            return;
        }
        self.acc += dt;
        let step = 1.0 / FPS;
        while self.acc >= step {
            self.acc -= step;
            let mut latest: Option<Frame> = None;
            let mut ended = false;
            loop {
                match self.rx.try_recv() {
                    Ok(f) => latest = Some(f),
                    Err(mpsc::TryRecvError::Empty) => break,
                    Err(mpsc::TryRecvError::Disconnected) => {
                        ended = true;
                        break;
                    }
                }
            }
            if ended {
                self.restart();
            }
            if let Some(f) = latest {
                // Rahmen kommen von mf schon auf Rastergroesse runtergerechnet, also nicht nochmal teilen.
                frame_to_grid(&f, &mut self.grid, 1);
                self.frames += 1;
            }
        }
    }
    fn grid(&self) -> &Grid {
        &self.grid
    }
    fn grid_mut(&mut self) -> &mut Grid {
        &mut self.grid
    }
    fn frames(&self) -> usize {
        self.frames
    }
}

pub fn spawn(id: &str, video: Option<&str>, size: (i32, i32)) -> Result<Box<dyn Native>, String> {
    match id {
        "video" => {
            let v = video.ok_or_else(|| "video noetig: --video PATH".to_string())?;
            Ok(Box::new(VideoAscii::new(v, size.0.max(1) as u32, size.1.max(1) as u32, 1.0)?))
        }
        other => Err(format!("unbekanntes natives Wallpaper: {other}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spawn_needs_video_and_known_ids() {
        let e = match spawn("video", None, (960, 540)) { Err(e) => e, Ok(_) => panic!("sollte fehlen") };
        assert!(e.contains("video"), "{e}");
        let e = match spawn("nope", Some("x.mp4"), (960, 540)) { Err(e) => e, Ok(_) => panic!("sollte fehlen") };
        assert!(e.contains("unbekannt"), "{e}");
        let e = match spawn("video", Some("irgendwas-gibt-es-nicht.mp4"), (960, 540)) { Err(e) => e, Ok(_) => panic!("sollte fehlen") };
        assert!(e.contains("video fehlt"), "{e}");
    }

    #[test]
    fn tick_respects_pause_and_grid_size() {
        let mut v = VideoAscii { video: "x.mp4".into(), grid: Grid::new(4, 4), rx: { let (tx, rx) = mpsc::channel(); drop(tx); rx }, acc: 0.0, frames: 0 };
        v.tick(1.0, true);
        assert!(v.acc <= 1.0 / FPS + 1e-9);
        v.tick(1.0, false);
        // disconnected stream: restart fails silently (file missing), grid stays
        assert_eq!((v.grid().cols, v.grid().rows), (4, 4));
    }
}