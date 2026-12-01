"use client";
import dynamic from "next/dynamic";

/** The booth uses canvas, WebGL and the camera, so it only renders in the browser. */
export const PhotoBoothClient = dynamic(() => import("./PhotoBooth").then((m) => m.PhotoBooth), { ssr: false });
