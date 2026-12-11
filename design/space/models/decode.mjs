import fs from "node:fs";
const [wasmPath, dir] = process.argv.slice(2);
const {instance} = await WebAssembly.instantiate(fs.readFileSync(wasmPath), {});
const w = instance.exports;
const store = bytes => {
  const ptr = w.wedeo_alloc(bytes.length);
  new Uint8Array(w.memory.buffer, ptr, bytes.length).set(bytes);
  return [ptr, bytes.length];
};
const args = [...store(fs.readFileSync(dir + "/sample.mp4")), ...store(Buffer.from("sample.mp4"))];
const bytes = () => Buffer.from(w.memory.buffer, w.wedeo_bytes_ptr(), w.wedeo_bytes_len());
const check = code => {
  if (code < 0) throw new Error(Buffer.from(w.memory.buffer, w.wedeo_error_ptr(), w.wedeo_error_len()).toString());
  return code;
};
check(w.wedeo_video_open(...args));
let count = 0;
while (check(w.wedeo_video_next_frame()) > 0)
  fs.writeFileSync(dir + "/" + count++ + ".rgba", bytes());
w.wedeo_video_close();
check(w.wedeo_export_wav(...args, 48000, 1));
fs.writeFileSync(dir + "/decoded.wav", bytes());
console.log(count + " Wedeo frames, WAV bytes " + bytes().length);
