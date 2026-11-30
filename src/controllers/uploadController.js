exports.uploadFile = (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      message: 'Please select a file to upload.'
    });
  }

  return res.json({
    file: {
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      url: `/uploads/${req.file.filename}`
    }
  });
};
