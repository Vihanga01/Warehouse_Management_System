const { validationResult } = require("express-validator");
const Equipment = require("../models/Equipment");
const { asyncHandler } = require("../middleware/errorMiddleware");

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

function buildEquipmentFilter(query) {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search) {
    const term = query.search.trim();
    if (term) {
      const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: rx }, { category: rx }];
    }
  }

  if (query.category) {
    filter.category = new RegExp(
      `^${query.category.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i"
    );
  }

  return filter;
}

function normalizeQuantities(body, existing = null) {
  const quantity =
    body.quantity !== undefined
      ? Number(body.quantity)
      : existing
        ? existing.quantity
        : undefined;

  let reservedQuantity =
    body.reservedQuantity !== undefined
      ? Number(body.reservedQuantity)
      : existing
        ? existing.reservedQuantity
        : 0;

  let availableQuantity =
    body.availableQuantity !== undefined
      ? Number(body.availableQuantity)
      : existing
        ? existing.availableQuantity
        : undefined;

  if (quantity === undefined) {
    return { quantity, availableQuantity, reservedQuantity };
  }

  if (Number.isNaN(reservedQuantity) || reservedQuantity < 0) {
    reservedQuantity = 0;
  }

  if (availableQuantity === undefined) {
    availableQuantity = Math.max(0, quantity - reservedQuantity);
  }

  return { quantity, availableQuantity, reservedQuantity };
}

const createEquipment = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: "Validation failed", errors: errors.array() });
  }

  const { name, category, location, status, description } = req.body;
  const { quantity, availableQuantity, reservedQuantity } = normalizeQuantities(req.body);

  const doc = await Equipment.create({
    name,
    category,
    quantity,
    availableQuantity,
    reservedQuantity,
    location,
    ...(status && { status }),
    description: description ?? "",
  });

  res.status(201).json(doc);
});

const getEquipmentList = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: "Validation failed", errors: errors.array() });
  }

  const { page, limit, skip } = parsePagination(req.query);
  const filter = buildEquipmentFilter(req.query);

  const [items, total] = await Promise.all([
    Equipment.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Equipment.countDocuments(filter),
  ]);

  res.json({
    data: items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 0,
    },
  });
});

const getEquipmentById = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    return res.status(404).json({ message: "Equipment not found" });
  }
  res.json(equipment);
});

const updateEquipment = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: "Validation failed", errors: errors.array() });
  }

  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    return res.status(404).json({ message: "Equipment not found" });
  }

  const {
    name,
    category,
    location,
    description,
    damagedAmount,
    status: newStatus,
  } = req.body;

  if (name !== undefined) equipment.name = name;
  if (category !== undefined) equipment.category = category;
  if (location !== undefined) equipment.location = location;
  if (description !== undefined) equipment.description = description;

  let q = equipment.quantity;
  let r = equipment.reservedQuantity;
  let a = equipment.availableQuantity;

  if (req.body.quantity !== undefined) q = Number(req.body.quantity);
  if (req.body.reservedQuantity !== undefined) r = Number(req.body.reservedQuantity);
  if (req.body.availableQuantity !== undefined) a = Number(req.body.availableQuantity);

  if (
    req.body.availableQuantity === undefined &&
    (req.body.quantity !== undefined || req.body.reservedQuantity !== undefined)
  ) {
    a = Math.min(a, Math.max(0, q - r));
  }

  if (newStatus === "DAMAGED") {
    const raw =
      damagedAmount !== undefined && damagedAmount !== "" ? Number(damagedAmount) : a;
    const reduceBy = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    a = Math.max(0, a - reduceBy);
    equipment.status = "DAMAGED";
  } else if (newStatus !== undefined) {
    equipment.status = newStatus;
  }

  equipment.quantity = q;
  equipment.reservedQuantity = r;
  equipment.availableQuantity = a;

  try {
    await equipment.save();
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }

  res.json(equipment);
});

const deleteEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.findById(req.params.id);
  if (!equipment) {
    return res.status(404).json({ message: "Equipment not found" });
  }
  await equipment.deleteOne();
  res.status(204).send();
});

module.exports = {
  createEquipment,
  getEquipmentList,
  getEquipmentById,
  updateEquipment,
  deleteEquipment,
};
