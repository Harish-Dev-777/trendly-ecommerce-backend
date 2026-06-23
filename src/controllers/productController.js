const prisma = require("../lib/prisma");
const fs = require("fs");
const path = require("path");

// Helper to build the full image URL from a request
const getImageUrl = (req, filename) => {
  if (!filename) return null;
  return `${req.protocol}://${req.get("host")}/uploads/${filename}`;
};

// Helper to delete an uploaded image file
const deleteImageFile = (filename) => {
  if (!filename) return;
  const filePath = path.join(__dirname, "../../uploads", filename);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== "ENOENT") {
      console.error("Error deleting image file:", err.message);
    }
  });
};

// GET /api/products - Get all products
const getAllProducts = async (req, res) => {
  try {
    const { category, sort, order, search } = req.query;

    // Build filter object
    const where = {};

    if (category) {
      where.category = category;
    }

    if (search) {
      where.name = {
        contains: search,
        mode: "insensitive",
      };
    }

    // Build sort object
    const orderBy = {};
    if (sort) {
      orderBy[sort] = order === "desc" ? "desc" : "asc";
    } else {
      orderBy.id = "asc";
    }

    const products = await prisma.product.findMany({
      where,
      orderBy,
    });

    // Map image filenames to full URLs
    const productsWithUrls = products.map((product) => ({
      ...product,
      image: getImageUrl(req, product.image),
    }));

    res.json({
      success: true,
      count: productsWithUrls.length,
      data: productsWithUrls,
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch products",
      error: error.message,
    });
  }
};

// GET /api/products/:id - Get single product by ID
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id: parseInt(id) },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${id} not found`,
      });
    }

    res.json({
      success: true,
      data: {
        ...product,
        image: getImageUrl(req, product.image),
      },
    });
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch product",
      error: error.message,
    });
  }
};

// POST /api/products - Create a new product (multipart/form-data with image file)
const createProduct = async (req, res) => {
  try {
    const { name, price, offerPrice, category, rating, numReviews } = req.body;

    // Validate required fields
    if (!name || !price || !category) {
      // Clean up uploaded file if validation fails
      if (req.file) deleteImageFile(req.file.filename);
      return res.status(400).json({
        success: false,
        message: "Name, price, and category are required fields",
      });
    }

    // Get the uploaded image filename (if any)
    const imageFilename = req.file ? req.file.filename : null;

    const product = await prisma.product.create({
      data: {
        name,
        price: parseFloat(price),
        offerPrice: offerPrice ? parseFloat(offerPrice) : null,
        image: imageFilename,
        category,
        rating: rating ? parseFloat(rating) : 0,
        numReviews: numReviews ? parseInt(numReviews) : 0,
      },
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: {
        ...product,
        image: getImageUrl(req, product.image),
      },
    });
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file) deleteImageFile(req.file.filename);
    console.error("Error creating product:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create product",
      error: error.message,
    });
  }
};

// PUT /api/products/:id - Update a product (multipart/form-data with optional image file)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, offerPrice, category, rating, numReviews } = req.body;

    // Check if product exists
    const existing = await prisma.product.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existing) {
      // Clean up uploaded file if product not found
      if (req.file) deleteImageFile(req.file.filename);
      return res.status(404).json({
        success: false,
        message: `Product with ID ${id} not found`,
      });
    }

    // Build update data
    const updateData = {};

    if (name) updateData.name = name;
    if (price) updateData.price = parseFloat(price);
    if (offerPrice !== undefined) {
      updateData.offerPrice = offerPrice ? parseFloat(offerPrice) : null;
    }
    if (category) updateData.category = category;
    if (rating !== undefined) updateData.rating = parseFloat(rating);
    if (numReviews !== undefined) updateData.numReviews = parseInt(numReviews);

    // Handle image update
    if (req.file) {
      // Delete the old image file
      deleteImageFile(existing.image);
      updateData.image = req.file.filename;
    }

    const product = await prisma.product.update({
      where: { id: parseInt(id) },
      data: updateData,
    });

    res.json({
      success: true,
      message: "Product updated successfully",
      data: {
        ...product,
        image: getImageUrl(req, product.image),
      },
    });
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file) deleteImageFile(req.file.filename);
    console.error("Error updating product:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update product",
      error: error.message,
    });
  }
};

// DELETE /api/products/:id - Delete a product
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if product exists
    const existing = await prisma.product.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: `Product with ID ${id} not found`,
      });
    }

    // Delete the image file from disk
    deleteImageFile(existing.image);

    await prisma.product.delete({
      where: { id: parseInt(id) },
    });

    res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete product",
      error: error.message,
    });
  }
};

// GET /api/products/categories - Get all unique categories
const getCategories = async (req, res) => {
  try {
    const categories = await prisma.product.findMany({
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });

    res.json({
      success: true,
      data: categories.map((c) => c.category),
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch categories",
      error: error.message,
    });
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
};
