import mongoose from 'mongoose';
import { jsonTransform } from './transform.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      minlength: [1, 'Author name cannot be empty'],
      maxlength: [120, 'Author name is too long'],
      unique: true,
    },
    country: {
      type: String,
      trim: true,
      maxlength: [100, 'Country name is too long'],
      default: '',
    },
    birthYear: {
      type: Number,
      min: [0, 'Birth year must be positive'],
      max: [new Date().getFullYear(), 'Birth year cannot be in the future'],
      default: null,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [1000, 'Bio is too long'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: jsonTransform,
  }
);

const Author = mongoose.model('Author', authorSchema);

export default Author;

