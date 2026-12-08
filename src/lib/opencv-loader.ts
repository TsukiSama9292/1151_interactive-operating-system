// 唯一直接 import OpenCV 的模組。
// 套件是 CJS：Next/Turbopack 會把 module namespace 本身視為 thenable，
// 直接 `await import("@techstark/opencv-js")` 會踩到
// `Promise.prototype.then called on incompatible receiver [object Module]`。
// 靜態 import 取得 module.exports 後以一般 default export 轉出，讓 camera.ts 安全地動態 import。
import cv from "@techstark/opencv-js";

export default cv;
