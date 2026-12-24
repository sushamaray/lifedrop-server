import { Router } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";

import {
  uploadAvatarController,
} from "./upload.controller.js";

const router = Router();

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 2,
  },

  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(new Error("UNSUPPORTED_IMAGE_TYPE"));
      return;
    }

    callback(null, true);
  },
});

const rateLimitResponse = {
  success: false,
  message: "Too many image uploads. Please try again later.",
};

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: rateLimitResponse,
});

const globalUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 100,
  keyGenerator: () => "avatar-upload-global",
  standardHeaders: false,
  legacyHeaders: false,
  message: rateLimitResponse,
});

router.post(
  "/avatar",
  uploadLimiter,
  globalUploadLimiter,
  (req, res, next) => {
    if (!req.is("multipart/form-data")) {
      res.status(415).json({
        success: false,
        message: "Multipart image upload is required.",
      });
      return;
    }

    upload.single("image")(req, res, (error) => {
      if (!error) {
        next();
        return;
      }

      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        res.status(413).json({
          success: false,
          message: "Image size must not exceed 5 MB.",
        });
        return;
      }

      if (
        error instanceof Error &&
        error.message === "UNSUPPORTED_IMAGE_TYPE"
      ) {
        res.status(400).json({
          success: false,
          message: "Only JPG, PNG and WebP images are supported.",
        });
        return;
      }

      res.status(400).json({
        success: false,
        message: "Invalid image upload.",
      });
    });
  },
  uploadAvatarController
);

export default router;