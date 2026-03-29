const mongoose = require("mongoose");

const STATUS = ["AVAILABLE", "DAMAGED", "OUT_OF_STOCK"];

const equipmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0, "Quantity cannot be negative"],
    },
    availableQuantity: {
      type: Number,
      required: [true, "Available quantity is required"],
      min: [0, "Available quantity cannot be negative"],
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: [0, "Reserved quantity cannot be negative"],
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },
    status: {
      type: String,
      enum: STATUS,
      default: "AVAILABLE",
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

equipmentSchema.pre("validate", function (next) {
  if (this.quantity > 0 && this.status === "OUT_OF_STOCK") {
    return next(
      new Error("status OUT_OF_STOCK is only valid when quantity is 0")
    );
  }
  if (this.quantity === 0) {
    this.status = "OUT_OF_STOCK";
    this.availableQuantity = 0;
    this.reservedQuantity = 0;
  }
  if (this.availableQuantity > this.quantity) {
    return next(new Error("availableQuantity cannot exceed quantity"));
  }
  if (this.availableQuantity + this.reservedQuantity > this.quantity) {
    return next(
      new Error("availableQuantity plus reservedQuantity cannot exceed quantity")
    );
  }
  next();
});

equipmentSchema.pre("save", function (next) {
  if (this.quantity === 0) {
    this.status = "OUT_OF_STOCK";
  }
  next();
});

module.exports = mongoose.model("Equipment", equipmentSchema);
module.exports.STATUS = STATUS;
