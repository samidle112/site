const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const cloudinary = require("cloudinary").v2;

const app = express();
app.use(cors({
  origin: ["https://philosophical-environment-146648.framer.app/"] // 👈 replace with your Framer URL
}));

// Cloudinary config — use env variables (never hardcode secrets)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({ dest: "uploads/" });

// Current session file path
let filePath = `uploads/session-${Date.now()}.webm`;

// ===== Receive chunks =====
app.post("/upload-chunk", upload.single("chunk"), (req, res) => {
  try {
    const tempPath = req.file.path;
    const data = fs.readFileSync(tempPath);

    fs.appendFileSync(filePath, data);  // accumulate chunks
    fs.unlinkSync(tempPath);            // delete temp

    console.log("Chunk saved");
    res.sendStatus(200);
  } catch (err) {
    console.error("Chunk error:", err);
    res.sendStatus(500);
  }
});

// ===== Finalize + upload to Cloudinary =====
app.post("/finalize", async (req, res) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: "video",           // required for .webm
      folder: "recordings",             // organizes in Cloudinary dashboard
      public_id: `recording-${Date.now()}`,
      chunk_size: 6000000,              // 6MB chunks for large files
    });

    console.log("Uploaded to Cloudinary:", result.secure_url);

    // Cleanup local file
    fs.unlinkSync(filePath);

    // Reset for next session
    filePath = `uploads/session-${Date.now()}.webm`;

    res.json({ url: result.secure_url }); // return the video URL
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).send("Upload failed");
  }
});

app.get("/", (req, res) => res.send("Server is working"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on port " + PORT));