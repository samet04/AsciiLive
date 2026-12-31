//! Nativer Renderer: zeichnet das Zell-Raster als instanzierte Glyph-Quads aus der Atlas-Textur.
//! Pro Rahmen: ein BufferSubData und ein gezeichnetes Aufruf (DrawArraysInstanced).
use super::atlas::Atlas;
use super::Grid;
use crate::engine::egl::{egl, Context, Egl, Surface};
use crate::engine::gl::*;
use std::ffi::{CString, c_void};

/// Pro Zelle zwei Woerter: [Farbwort 0xRRGGBBAA premultipliziert, u0 der Atlas-Zelle als Float-Bits].
pub fn instance_data(grid: &Grid, atlas: &Atlas) -> Vec<u32> {
    let mut out = Vec::with_capacity(grid.chars.len() * 2);
    for (i, &c) in grid.chars.iter().enumerate() {
        let u0 = (c as f32 * atlas.cell as f32) / atlas.w as f32;
        out.push(grid.rgba[i]);
        out.push(u0.to_bits());
    }
    out
}

const VERT: &str = "#version 300 es\nprecision highp float;\nlayout(location=0) in vec2 corner;\nlayout(location=1) in vec2 inst;\nout vec4 vcol;\nout vec2 vuv;\nuniform float ucols;\nuniform vec2 ucell;\nuniform vec2 ures;\nuniform vec2 utex;\nvoid main(){\n uint cb = floatBitsToUint(inst.x);\n vcol = vec4(float((cb >> 24) & 0xffu)/255.0, float((cb >> 16) & 0xffu)/255.0, float((cb >> 8) & 0xffu)/255.0, float(cb & 0xffu)/255.0);\n vuv = vec2(inst.y + corner.x * utex.x, corner.y * utex.y);\n float fi = float(gl_InstanceID);\n vec2 px = vec2(mod(fi, ucols), floor(fi / ucols)) * ucell + corner * ucell;\n vec2 ndc = px / ures * 2.0 - 1.0;\n gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);\n}\n";

const FRAG: &str = "#version 300 es\nprecision mediump float;\nin vec4 vcol;\nin vec2 vuv;\nuniform sampler2D ut;\nout vec4 fc;\nvoid main(){ fc = texture(ut, vuv) * vcol; }\n";

// Bisect-Hilfe: einfarbiges Vollbild, um Pipeline von Shader-Logik zu trennen.
const VERT_SOLID: &str = "#version 300 es\nprecision highp float;\nlayout(location=0) in vec2 corner;\nlayout(location=1) in vec2 inst;\nvoid main(){\n vec2 ndc = corner * 2.0 - 1.0;\n gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);\n}\n";

const FRAG_SOLID: &str = "#version 300 es\nprecision mediump float;\nout vec4 fc;\nvoid main(){ fc = vec4(1.0, 0.0, 0.0, 1.0); }\n";

enum Place { Window(isize, bool), Pbuffer(i32, i32) }

pub struct Renderer {
    e: &'static Egl,
    ctx: Context,
    surf: Surface,
    place: Place,
    tex: u32,
    prog: u32,
    quad: u32,
    inst: u32,
    vao: u32,
    u_cols: i32,
    u_cell: i32,
    u_res: i32,
    u_tex: i32,
    u_smp: i32,
    w: u32,
    h: u32,
    cell: u32,
}

fn shader(gl: &Gl, kind: u32, src: &str) -> Result<u32, String> {
    let s = unsafe { (gl.CreateShader)(kind) };
    let z = src.as_bytes();
    let p = z.as_ptr() as *const i8;
    let sp: *const i8 = p;
    let len = z.len() as i32;
    unsafe { (gl.ShaderSource)(s, 1, &sp, &len); (gl.CompileShader)(s) };
    let mut ok = 1i32;
    unsafe { (gl.GetShaderiv)(s, COMPILE_STATUS, &mut ok) };
    if ok == 0 {
        let mut buf = vec![0u8; 1024];
        let mut l2 = 0i32;
        unsafe { (gl.GetShaderInfoLog)(s, 1024, &mut l2, buf.as_mut_ptr() as *mut std::ffi::c_char) };
        let n = l2.max(0) as usize;
        Err(format!("shader compile: {}", String::from_utf8_lossy(&buf[..n])))
    } else {
        Ok(s)
    }
}

impl Renderer {
    pub fn new(gl: &Gl, atlas: &Atlas, windowed: Option<isize>) -> Result<Renderer, String> {
        let e = egl()?;
        let place = match windowed {
            Some(h) => Place::Window(h, false),
            None => Place::Pbuffer(0, 0),
        };
        let ctx = e.context(None)?;
        let surf = match place {
            Place::Window(h, composed) => e.window(h as *mut c_void, composed)?,
            Place::Pbuffer(w, h) => e.offscreen(w.max(64), h.max(64))?,
        };
        let mc = e.make_current(surf, ctx);
        let mcerr = unsafe { (gl.GetError)() };
        if !mc { return Err(format!("make_current {:x}", mcerr)); }

        let solid = std::env::var_os("AL_SOLID").is_some();
        let vs = shader(gl, VERTEX_SHADER, if solid { VERT_SOLID } else { VERT })?;
        let fs = shader(gl, FRAGMENT_SHADER, if solid { FRAG_SOLID } else { FRAG })?;
        let prog = unsafe { (gl.CreateProgram)() };
        unsafe { (gl.AttachShader)(prog, vs); (gl.AttachShader)(prog, fs); (gl.LinkProgram)(prog) };
        let mut ok = 1i32;
        unsafe { (gl.GetProgramiv)(prog, LINK_STATUS, &mut ok) };
        if ok == 0 { return Err("programm link".into()); }

        let mut tex = 0u32;
        let mut quad = 0u32;
        let mut inst = 0u32;
        let mut vao = 0u32;
        unsafe {
            (gl.GenTextures)(1, &mut tex);
            (gl.BindTexture)(TEXTURE_2D, tex);
            (gl.TexImage2D)(TEXTURE_2D, 0, RGBA8 as i32, atlas.w as i32, atlas.h as i32, 0, RGBA, UNSIGNED_BYTE, atlas.rgba.as_ptr() as *const c_void);
            (gl.TexParameteri)(TEXTURE_2D, MIN_FILTER, LINEAR);
            (gl.TexParameteri)(TEXTURE_2D, MAG_FILTER, LINEAR);
            (gl.TexParameteri)(TEXTURE_2D, WRAP_S, CLAMP);
            (gl.TexParameteri)(TEXTURE_2D, WRAP_T, CLAMP);
            (gl.GenVertexArrays)(1, &mut vao);
            (gl.BindVertexArray)(vao);
            (gl.GenBuffers)(1, &mut quad);
            (gl.BindBuffer)(ARRAY_BUFFER, quad);
            let corners: [f32; 12] = [0.0, 0.0, 1.0, 0.0, 1.0, 1.0, 0.0, 0.0, 1.0, 1.0, 0.0, 1.0];
            (gl.BufferData)(ARRAY_BUFFER, (12 * 4) as isize, corners.as_ptr() as *const c_void, STATIC_DRAW);
            (gl.VertexAttribPointer)(0, 2, FLOAT, 0, 8, std::ptr::null());
            (gl.EnableVertexAttribArray)(0);
            (gl.GenBuffers)(1, &mut inst);
            (gl.BindBuffer)(ARRAY_BUFFER, inst);
            (gl.VertexAttribPointer)(1, 2, FLOAT, 0, 8, std::ptr::null());
            (gl.EnableVertexAttribArray)(1);
            (gl.VertexAttribDivisor)(1, 1);
        };
        // Namen muessen NUL-terminiert sein: rohe &str endet nicht mit 0, GL liest weiter und findet nichts (-1).
        let u = |n: &str| { let n = CString::new(n).unwrap(); unsafe { (gl.GetUniformLocation)(prog, n.as_ptr()) } };
        Ok(Renderer {
            e, ctx, surf, place, tex, prog, quad, inst, vao,
            u_cols: u("ucols"), u_cell: u("ucell"), u_res: u("ures"), u_tex: u("utex"), u_smp: u("ut"),
            w: 0, h: 0, cell: 0,
        })
    }

    pub fn resize(&mut self, gl: &Gl, w: u32, h: u32, cell: u32) {
        self.w = w.max(1);
        self.h = h.max(1);
        self.cell = cell.max(1);
        if let Place::Pbuffer(..) = self.place {
            self.e.destroy_surface(self.surf);
            if let Ok(s) = self.e.offscreen(self.w as i32, self.h as i32) {
                self.surf = s;
            }
            self.e.make_current(self.surf, self.ctx);
        }
        unsafe {
            (gl.Viewport)(0, 0, self.w as i32, self.h as i32);
        }
    }

    pub fn draw(&mut self, gl: &Gl, grid: &Grid, atlas: &Atlas) {
        let data = instance_data(grid, atlas);
        unsafe {
            (gl.BindVertexArray)(self.vao);
            (gl.BindBuffer)(ARRAY_BUFFER, self.inst);
            (gl.BufferData)(ARRAY_BUFFER, (data.len() * 4) as isize, data.as_ptr() as *const c_void, STREAM_DRAW);
            (gl.BindBuffer)(ARRAY_BUFFER, self.quad);
            (gl.VertexAttribPointer)(0, 2, FLOAT, 0, 8, std::ptr::null());
            (gl.BindBuffer)(ARRAY_BUFFER, self.inst);
            (gl.VertexAttribPointer)(1, 2, FLOAT, 0, 8, std::ptr::null());
            (gl.VertexAttribDivisor)(1, 1);
            (gl.ActiveTexture)(TEXTURE0);
            (gl.BindTexture)(TEXTURE_2D, self.tex);
            (gl.UseProgram)(self.prog);
            (gl.Uniform1f)(self.u_cols, grid.cols as f32);
            (gl.Uniform2f)(self.u_cell, self.cell as f32, self.cell as f32);
            (gl.Uniform2f)(self.u_res, self.w as f32, self.h as f32);
            (gl.Uniform2f)(self.u_tex, (self.cell as f32) / (atlas.w as f32), (self.cell as f32) / (atlas.h as f32));
            (gl.Uniform1i)(self.u_smp, 0);
            (gl.Enable)(BLEND);
            (gl.BlendFunc)(ONE, ONE_MINUS_SRC_ALPHA);
            (gl.ClearColor)(0.0, 0.0, 0.0, 1.0);
            (gl.Clear)(COLOR_BUFFER_BIT);
            (gl.DrawArraysInstanced)(TRIANGLES, 0, 6, grid.chars.len() as i32);
        }
        match self.place {
            Place::Window(..) => {
                self.e.swap(self.surf);
            }
            Place::Pbuffer(..) => {}
        }
    }

    /// Liest das Bild zurück (unten nach oben gekehrt) fuer --png.
    pub fn shot(&mut self, gl: &Gl) -> (u32, u32, Vec<u8>) {
        let mut data = vec![0u8; self.w as usize * self.h as usize * 4];
        unsafe {
            (gl.ReadPixels)(0, 0, self.w as i32, self.h as i32, RGBA, UNSIGNED_BYTE, data.as_mut_ptr() as *mut c_void);
        }
        let mut out = data.clone();
        let row = self.w as usize * 4;
        let h = self.h as usize;
        for y in 0..h / 2 {
            for x in 0..row {
                let a = y * row + x;
                let b = (h - 1 - y) * row + x;
                out.swap(a, b);
            }
        }
        (self.w, self.h, out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn atlas() -> Atlas {
        Atlas { cell: 4, w: 8, h: 4, rgba: vec![0u8; 8 * 4 * 4], index: HashMap::new(), box_index: 1 }
    }

    #[test]
    fn instance_data_packs_color_and_uv_per_cell() {
        let mut g = Grid::new(2, 2);
        g.chars[0] = 1;
        g.chars[3] = 2;
        g.rgba[0] = 0xff00ff00;
        g.rgba[3] = 0xff0000ff;
        let a = atlas();
        let d = instance_data(&g, &a);
        assert_eq!(d.len(), 8);
        assert_eq!(d[0], 0xff00ff00);
        assert_eq!(d[1], (0.5f32).to_bits()); // Zelle 1 von 2 in einer Zeile
        assert_eq!(d[6], 0xff0000ff);
        assert_eq!(d[7], (1.0f32).to_bits());
    }

    #[test]
    fn instance_data_empty_grid_is_empty() {
        let g = Grid::new(0, 0);
        assert!(instance_data(&g, &atlas()).is_empty());
    }
}