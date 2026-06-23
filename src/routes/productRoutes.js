const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
} = require("../controllers/productController");

// GET  /api/products/categories - Get all unique categories
router.get("/products/categories", getCategories);

// GET  /api/products     - Get all products (supports ?category=, ?search=, ?sort=, ?order=)
router.get("/products", getAllProducts);

// GET  /api/products/:id - Get a single product
router.get("/products/:id", getProductById);

// POST /api/products     - Create a new product (multipart/form-data, field name: "image")
router.post("/products", upload.single("image"), createProduct);

// PUT  /api/products/:id - Update a product (multipart/form-data, field name: "image")
router.put("/products/:id", upload.single("image"), updateProduct);

// DELETE /api/products/:id - Delete a product
router.delete("/products/:id", deleteProduct);

module.exports = router;
