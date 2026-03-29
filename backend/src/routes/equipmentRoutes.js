const express = require("express");
const { body, param, query } = require("express-validator");
const {
  createEquipment,
  getEquipmentList,
  getEquipmentById,
  updateEquipment,
  deleteEquipment,
} = require("../controllers/equipmentController");
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const { STATUS } = require("../models/Equipment");

const mutationRoles = ["STORE_KEEPER", "WAREHOUSE_MANAGER", "MANAGER"];

const router = express.Router();

router.use(protect);

const equipmentValidators = [
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("category").trim().notEmpty().withMessage("Category is required"),
  body("quantity").isInt({ min: 0 }).withMessage("Quantity must be a non-negative integer"),
  body("availableQuantity")
    .optional()
    .isInt({ min: 0 })
    .withMessage("availableQuantity must be a non-negative integer"),
  body("reservedQuantity")
    .optional()
    .isInt({ min: 0 })
    .withMessage("reservedQuantity must be a non-negative integer"),
  body("location").trim().notEmpty().withMessage("Location is required"),
  body("status")
    .optional()
    .isIn(STATUS)
    .withMessage(`status must be one of: ${STATUS.join(", ")}`),
  body("description").optional().isString(),
];

router.post("/", authorize(...mutationRoles), equipmentValidators, createEquipment);

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
    query("status").optional().isIn(STATUS),
    query("search").optional().isString().trim(),
    query("category").optional().isString().trim(),
  ],
  getEquipmentList
);

router.get("/:id", [param("id").isMongoId().withMessage("Invalid equipment id")], getEquipmentById);

router.put(
  "/:id",
  authorize(...mutationRoles),
  [
    param("id").isMongoId().withMessage("Invalid equipment id"),
    body("name").optional().trim().notEmpty(),
    body("category").optional().trim().notEmpty(),
    body("quantity").optional().isInt({ min: 0 }),
    body("availableQuantity").optional().isInt({ min: 0 }),
    body("reservedQuantity").optional().isInt({ min: 0 }),
    body("location").optional().trim().notEmpty(),
    body("status").optional().isIn(STATUS),
    body("description").optional().isString(),
    body("damagedAmount")
      .optional()
      .isInt({ min: 0 })
      .withMessage("damagedAmount must be a non-negative integer"),
  ],
  updateEquipment
);

router.delete(
  "/:id",
  authorize(...mutationRoles),
  [param("id").isMongoId().withMessage("Invalid equipment id")],
  deleteEquipment
);

module.exports = router;
