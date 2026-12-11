//! The C ABI that static/js/space.js calls. One scene per page; JS reads the
//! buffers straight out of linear memory after each `frame`.

use crate::Scene;

static mut SCENE: Option<Scene> = None;

fn scene() -> &'static mut Scene {
    // SAFETY: wasm32-unknown-unknown runs single-threaded and `init` runs
    // first; nothing holds the reference across calls.
    unsafe { (*core::ptr::addr_of_mut!(SCENE)).as_mut().expect("init first") }
}

#[unsafe(no_mangle)]
pub extern "C" fn init(width: f32, height: f32, still: u32) {
    // SAFETY: as in `scene`.
    unsafe { *core::ptr::addr_of_mut!(SCENE) = Some(Scene::new(width, height, still != 0)) };
}

#[unsafe(no_mangle)]
pub extern "C" fn resize(width: f32, height: f32) {
    scene().resize(width, height);
}

#[unsafe(no_mangle)]
pub extern "C" fn pointer(x: f32, y: f32, inside: u32) {
    scene().pointer(x, y, inside != 0);
}

#[unsafe(no_mangle)]
pub extern "C" fn drag(dx: f32) {
    scene().drag(dx);
}

#[unsafe(no_mangle)]
pub extern "C" fn click(x: f32, y: f32) -> i32 {
    scene().click(x, y)
}

#[unsafe(no_mangle)]
pub extern "C" fn step(by: i32) {
    scene().step(by);
}

#[unsafe(no_mangle)]
pub extern "C" fn focus(i: i32) {
    scene().set_focus(i);
}

/// Advance to `t` seconds; returns the number of box instances.
#[unsafe(no_mangle)]
pub extern "C" fn frame(t: f32) -> u32 {
    let s = scene();
    s.frame(t);
    (s.instances.len() / crate::INSTANCE) as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn instances() -> *const f32 {
    scene().instances.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn uniforms() -> *const f32 {
    scene().uniforms.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn labels() -> *const f32 {
    scene().labels.as_ptr()
}

/// Part tags: `PART` floats each, as many as `part_count`.
#[unsafe(no_mangle)]
pub extern "C" fn parts() -> *const f32 {
    scene().parts.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn part_count() -> u32 {
    (scene().parts.len() / crate::PART) as u32
}

/// The parts' names as UTF-8, one per line, `part_names_len` bytes.
#[unsafe(no_mangle)]
pub extern "C" fn part_names() -> *const u8 {
    scene().part_names.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn part_names_len() -> u32 {
    scene().part_names.len() as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn hot() -> i32 {
    scene().hot
}

#[unsafe(no_mangle)]
pub extern "C" fn focused() -> i32 {
    scene().focus
}
