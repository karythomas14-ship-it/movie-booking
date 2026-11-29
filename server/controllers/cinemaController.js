const mongoose = require('mongoose');
const Cinema = require('../models/Cinema');

// Whitelist 5 trường nghiệp vụ — không cho phép _id
const ALLOWED_FIELDS = ['name', 'address', 'city', 'phone', 'latitude', 'longitude', 'status'];

const formatMongooseError = (err) => {
  if (err.name === 'ValidationError') {
    return Object.values(err.errors).map((error) => error.message);
  }
  if (err.name === 'CastError') {
    return [err.message];
  }
  return [];
};

// 1. GET /api/cinemas — Public, mặc định chỉ trả status 'active'
const getAllCinemas = async (req, res) => {
  try {
    const cinemas = await Cinema.find({ status: 'active' });

    res.status(200).json({
      success: true,
      message: 'Get data successfully',
      data: cinemas,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 2. GET /api/cinemas/:id — Public
const getCinemaById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID rạp không đúng định dạng ObjectId',
        errors: [],
      });
    }

    // Thay findById → findOne({ _id, status: 'active' })
    const cinema = await Cinema.findOne({
      _id: id,
      status: 'active',
    });

    if (!cinema) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy rạp',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Get data successfully',
      data: cinema,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 3. POST /api/cinemas — Admin
const createCinema = async (req, res) => {
  try {
    if (
      !req.body ||
      typeof req.body !== 'object' ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Request body không hợp lệ hoặc rỗng',
        errors: [],
      });
    }

    const dataToCreate = {};
    ALLOWED_FIELDS.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        dataToCreate[field] = req.body[field];
      }
    });

    if (Object.keys(dataToCreate).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không có trường hợp lệ nào được cung cấp',
        errors: [],
      });
    }

    const newCinema = new Cinema(dataToCreate);
    await newCinema.save();

    res.status(201).json({
      success: true,
      message: 'Cinema created successfully',
      data: newCinema,
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu không hợp lệ hoặc sai định dạng',
        errors: formatMongooseError(error),
      });
    }
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 4. PUT /api/cinemas/:id — Admin
const updateCinema = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID rạp không đúng định dạng ObjectId',
        errors: [],
      });
    }

    if (
      !req.body ||
      typeof req.body !== 'object' ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Request body không hợp lệ hoặc rỗng',
        errors: [],
      });
    }

    const dataToUpdate = {};
    ALLOWED_FIELDS.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        dataToUpdate[field] = req.body[field];
      }
    });

    if (Object.keys(dataToUpdate).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không có trường hợp lệ nào để cập nhật',
        errors: [],
      });
    }

    const updatedCinema = await Cinema.findByIdAndUpdate(
      id,
      dataToUpdate,
      { new: true, runValidators: true }
    );

    if (!updatedCinema) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy rạp',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Cinema updated successfully',
      data: updatedCinema,
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu không hợp lệ hoặc sai định dạng',
        errors: formatMongooseError(error),
      });
    }
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 5. DELETE /api/cinemas/:id — Admin, soft delete → status 'inactive'
const deleteCinema = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID rạp không đúng định dạng ObjectId',
        errors: [],
      });
    }

    const deletedCinema = await Cinema.findByIdAndUpdate(
      id,
      { status: 'inactive' },
      { new: true }
    );

    if (!deletedCinema) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy rạp',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Cinema status updated to inactive',
      data: deletedCinema,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

module.exports = {
  getAllCinemas,
  getCinemaById,
  createCinema,
  updateCinema,
  deleteCinema,
};