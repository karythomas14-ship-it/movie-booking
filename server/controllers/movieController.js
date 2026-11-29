const mongoose = require('mongoose');
const Movie = require('../models/Movie');

// Danh sách trường hợp lệ (Whitelist) theo Model Movie
const ALLOWED_FIELDS = [
  'title',
  'description',
  'duration',
  'genre',
  'director',
  'actors',
  'country',
  'language',
  'posterUrl',
  'trailerUrl',
  'releaseDate',
  'ageRating',
  'status',
];

// Hàm hỗ trợ chuẩn hóa lỗi Validation và CastError của Mongoose thành mảng string
const formatMongooseError = (err) => {
  if (err.name === 'ValidationError') {
    return Object.values(err.errors).map((error) => error.message);
  }
  if (err.name === 'CastError') {
    return [err.message];
  }
  return [];
};

// 1. GET /api/movies
const getAllMovies = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status !== undefined) {
      if (typeof status !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Query parameter status phải là chuỗi',
          errors: [],
        });
      }
      
      const validStatuses = ['now_showing', 'upcoming', 'ended'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Giá trị status không hợp lệ',
          errors: [],
        });
      }
      filter.status = status;
    }

    const movies = await Movie.find(filter);

    res.status(200).json({
      success: true,
      message: 'Get data successfully',
      data: movies,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 2. GET /api/movies/search?q=mai
const searchMovies = async (req, res) => {
  try {
    const { q } = req.query;

    if (q === undefined || typeof q !== 'string' || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Từ khóa tìm kiếm q là bắt buộc và không được để trống',
        errors: [],
      });
    }

    const keyword = q.trim();
    
    // Không escape Regex theo quyết định của PM/Tech Lead cho MVP
    const movies = await Movie.find({
      title: { $regex: keyword, $options: 'i' },
    });

    res.status(200).json({
      success: true,
      message: 'Search successfully',
      data: movies,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 3. GET /api/movies/:id
const getMovieById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID phim không đúng định dạng ObjectId',
        errors: [],
      });
    }

    const movie = await Movie.findById(id);

    if (!movie) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy phim',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Get data successfully',
      data: movie,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: [],
    });
  }
};

// 4. POST /api/movies
const createMovie = async (req, res) => {
  try {
    // Kiểm tra req.body hợp lệ
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Request body không hợp lệ hoặc rỗng',
        errors: [],
      });
    }

    const dataToCreate = {};
    
    // Whitelist: Chỉ lấy các trường có trong ALLOWED_FIELDS
    ALLOWED_FIELDS.forEach((field) => {
      // Sử dụng hasOwnProperty thay vì kiểm tra truthy để giữ lại các giá trị 0, false, null, ""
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

    const newMovie = new Movie(dataToCreate);
    await newMovie.save();

    res.status(201).json({
      success: true,
      message: 'Movie created successfully',
      data: newMovie,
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

// 5. PUT /api/movies/:id
const updateMovie = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID phim không đúng định dạng ObjectId',
        errors: [],
      });
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length === 0) {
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

    const updatedMovie = await Movie.findByIdAndUpdate(
      id,
      dataToUpdate,
      { new: true, runValidators: true }
    );

    if (!updatedMovie) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy phim',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Movie updated successfully',
      data: updatedMovie,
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

// 6. DELETE /api/movies/:id
const deleteMovie = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID phim không đúng định dạng ObjectId',
        errors: [],
      });
    }

    // Soft delete: Chuyển status thành 'ended'
    const deletedMovie = await Movie.findByIdAndUpdate(
      id,
      { status: 'ended' },
      { new: true }
    );

    if (!deletedMovie) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy phim',
        errors: [],
      });
    }

    res.status(200).json({
      success: true,
      message: 'Movie status updated to ended',
      data: deletedMovie,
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
  getAllMovies,
  searchMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
};