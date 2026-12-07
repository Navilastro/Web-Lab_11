import mongoose from 'mongoose';
import { jsonTransform } from './transform.js';

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      maxlength: [200, 'Book title is too long'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'Author is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required'],
      index: true,
    },
    genre: {
      type: String,
      required: [true, 'Genre is required'],
      trim: true,
      maxlength: [80, 'Genre is too long'],
    },
    status: {
      type: String,
      enum: ['want-to-read', 'reading', 'finished'],
      default: 'want-to-read',
    },
    rating: {
      type: Number,
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      default: null,
    },
    pages: {
      type: Number,
      min: [1, 'Pages must be at least 1'],
      default: null,
    },
    tags: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes are too long'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: jsonTransform,
  }
);

bookSchema.index({ owner: 1, title: 1, author: 1 }, { unique: true });

const Book = mongoose.model('Book', bookSchema);

export default Book;

