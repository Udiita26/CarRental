const mongoose = require('mongoose');

const carSchema = new mongoose.Schema({
  brand: {
    type: String,
    required: true,
  },
  model: {
    type: String,
    required: true,
  },
  year: {
    type: Number,
    required: true,
  },
  rentPerDay: {
    type: Number,
    required: true,
    min: 1
  },
  available: {
    type: Boolean,
    default: true,
  }
});

module.exports = mongoose.model('Car', carSchema);

