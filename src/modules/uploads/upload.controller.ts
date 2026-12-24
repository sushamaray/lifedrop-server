import type { Request, Response } from "express";

import { uploadAvatar } from "./upload.service.js";

function isSupportedImage(
  buffer: Buffer,
  mimeType: string
): boolean {
  const isJPEG =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPNG =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a,
      ])
    );

  const isWebP =
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return (
    (mimeType === "image/jpeg" && isJPEG) ||
    (mimeType === "image/png" && isPNG) ||
    (mimeType === "image/webp" && isWebP)
  );
}

export async function uploadAvatarController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.file) {
    res.status(400).json({
      success: false,
      message: "Please select an image.",
    });
    return;
  }

  if (
    !isSupportedImage(
      req.file.buffer,
      req.file.mimetype
    )
  ) {
    res.status(400).json({
      success: false,
      message: "Please upload a valid JPG, PNG or WebP image.",
    });
    return;
  }

  try {
    const image = await uploadAvatar(
      req.file.buffer
    );

    res.status(201).json({
      success: true,
      message: "Image uploaded successfully.",
      data: {
        image,
      },
    });
  } catch (error) {
    const unavailable =
      error instanceof Error &&
      error.message === "IMAGE_SERVICE_UNAVAILABLE";

    console.error(
      unavailable
        ? "Image upload service is not configured."
        : "Image provider upload failed."
    );

    res.status(unavailable ? 503 : 502).json({
      success: false,
      message: unavailable
        ? "Image upload service is temporarily unavailable."
        : "Unable to upload image. Please try again.",
    });
  }
}