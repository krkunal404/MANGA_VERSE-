const mongoose = require('mongoose');

// A single document ({ _id: 'seed' }) recording which version of the sample
// data is in the database, so new sample data is rolled out automatically.
const seedInfoSchema = new mongoose.Schema(
  {
    _id: { type: String },
    version: { type: Number, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SeedInfo', seedInfoSchema);
