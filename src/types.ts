import type { PosShiftAttribution } from './utils/posShiftAttribution';
export type UserRole =
  | 'owner'
  | 'admin'
  | 'CEO'
  | 'CEO / MD'
  | 'Branch Manager'
  | 'cashier'
  | 'pharmacist'
  | 'Dispenser'
  | 'Finance Head'
  | 'Finance Officer'
  | 'Accountant'
  | 'HR Head'
  | 'HR Support Personnel'
  | 'QA Head'
  | 'QA Officer'
  | 'Procurement Head'
  | 'Procurement Officer'
  | 'Logistics Head'
  | 'Transport & Logistics Personnel'
  | 'IT Head'
  | 'IT Support Staff'
  | 'Marketing Head'
  | 'Marketing Personnel'
  | 'Trainee'
  | 'Cleaner'
  | 'Staff'
  | string;

export interface Tenant {
  id: string;
  tenant_code?: string;
  name: string;
  slug: string;
  country: string;
  nda_reg_number: string;
  brand_colour: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  subscription_tier: 'basic' | 'standard' | 'enterprise';
  subscription_status: 'active' | 'inactive' | 'trial' | 'past_due' | 'unsubscribed' | 'expired';
  subscription_cycle: 'monthly' | 'annual';
  subscription_start: string;
  subscription_end: string;
  modules_enabled: string[];
  deployment_mode: 'single_branch' | 'multi_branch';
  branchLimit?: number;
  status: 'active' | 'inactive' | 'suspended' | 'deleted';
  created_at: string;
  created_by: string;
  acronym?: string;
  branding?: {
    companyName: string;
    ndaRegNumber: string;
    receiptFooter: string;
    logoUrl?: string;
  };
  features?: {
    posCheckoutV2Enabled?: boolean;
    [key: string]: unknown;
  };
  posCheckoutEngine?: 'legacy' | 'shadow' | 'v2';
  deleted?: boolean;
  deleted_at?: string;
  deletedAt?: string;
  deleted_expires_at?: string;
  original_slug?: string;
}

export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  branch_code: string;
  type: string; // Changed to string to be more flexible as per user examples
  status: 'Active' | 'Inactive' | 'Closed';
  address: string;
  phone: string;
  isMainBranch?: boolean;
  license_number?: string;
  license_expiry?: string;
  brandName?: string;
  brandPrimaryColor?: string;
  brandSecondaryColor?: string;
  brandSlogan?: string;
  brandLogoUrl?: string;
  brandNdaRegNumber?: string;
  brandReceiptFooter?: string;
  posCheckoutEngine?: 'legacy' | 'shadow' | 'v2';
  shifts?: BranchShifts;
  created_at: string;
  created_by: string;
}

export interface ShiftConfig {
  enabled: boolean;
  startTime: string;
  endTime: string;
}

export interface BranchShifts {
  dayShift: ShiftConfig;
  eveningShift: ShiftConfig;
  nightShift: ShiftConfig;
}

export interface Staff {
  id: string;
  uid: string;
  legacyStaffId?: string | null;
  staff_code?: string;
  tenantId: string;
  username: string;
  full_name: string;
  displayName?: string;
  fullName?: string;
  email: string;
  phone_number: string;
  role: UserRole;
  branch_id: string;
  branch_name?: string;
  department?: string;
  assigned_branches: string[];
  default_branch_id: string | null;
  status: 'active' | 'inactive' | 'suspended' | 'pending_it';
  active: boolean;
  password_set: boolean;
  password?: string;
  created_at: string;
  updatedAt?: string;
  jobTitle?: string;
  startDate?: string;
  employmentStatus?: string;
  remunerationType?: string;
  remunerationRate?: number;
  paymentMethod?: string;
  paymentDetails?: string;
  cadre?: string;
  licenseNumber?: string;
  licenseExpiryDate?: string;
  nssfEligible?: boolean;
  employmentType?: 'Full-Time' | 'Part-Time' | 'Resident Consultant' | 'Non-Resident Consultant' | 'Independent Contractor / Self-Employed' | 'Consultant' | 'Locum';
  tin?: string;
  salary_base?: number;
  expected_work_hours_per_day?: number;
  expected_days_per_month?: number;
  secondaryRoles?: string[];
  welfare_limit?: number;
  welfare_spent?: number;
}

export interface PlatformUser {
  id: string;
  email: string;
  role: 'super_admin' | 'support' | 'sales' | 'super_operator' | 'tmc_handler';
  full_name: string;
  name?: string;
  active: boolean;
  created_at: string;
  password_hash?: string;
  password?: string;
  assignedTenantId?: string;
  assignedTenantIds?: string[];
}

export interface SystemSettings {
  id: string;
  tenantId: string;
  multiBranchMode: boolean;
  allowBackdating: boolean;
  requireManagerOverride: boolean;
  taxRate: number;
  taxEngineEnabled: boolean;
  deploymentMode: 'Cloud' | 'On-Premise';
  currency: string;
  features?: { multiTierSellingEnabled?: boolean; [key: string]: boolean | undefined };
  updatedAt: string;
  updatedBy: string;
  tin?: string;
  branding: {
    companyName: string;
    tin?: string;
    ndaRegNumber: string;
    receiptFooter: string;
    logoUrl?: string;
  };
  operationalConfig?: {
    allowNegativeStock: boolean;
    requireBatchSelection: boolean;
    autoGenerateSKU: boolean;
    defaultTaxRate: number;
    receiptHeader: string;
    pos?: any;
    hr?: any;
    qa?: any;
    finance?: any;
    inventory?: {
      consumptionThresholds: {
        fast: number;
        moderate: number;
        slow: number;
      };
      expiryAlertWindows?: number[];
      safetyStockDays?: number;
      defaultLookbackPeriodMonths?: number;
      leadTimeFallbackDays?: number;
      allowNegativeStock?: boolean;
      requireBatchSelection?: boolean;
      autoGenerateSKU?: boolean;
      defaultTaxRate?: number;
      receiptHeader?: string;
    };
    predictive?: any;
    logistics?: any;
  };
  featureToggles?: {
    enableLoyalty: boolean;
    enableInsurance: boolean;
    enableMultiBranch: boolean;
    enableOperationalInventory: boolean;
    enableTelepharmacy: boolean;
    enablePredictiveAnalytics: boolean;
    enableWelfarePortal: boolean;
    enableTaxEngine: boolean;
  };
  numberingFormats?: {
    [key: string]: string;
  };
}

export interface AuditLog {
  id: string;
  tenantId: string;
  userId: string;
  user_id?: string;
  userName: string;
  userRole: string;
  module: string;
  actionType: string;
  action?: string;
  objectAffected: string;
  objectId: string;
  timestamp: string;
  details?: string;
  metadata?: any;
  receipt_id?: string;
}

export interface GlobalAuditLog extends AuditLog {}

export interface PendingActivation {
  id: string;
  tenantId: string;
  staffId: string;
  name: string;
  role: string;
  status: 'pending' | 'activated' | 'rejected';
  requestedAt: string;
  activatedAt?: string;
  activatedBy?: string;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'down';
  lastChecked: string;
  services: {
    database: boolean;
    auth: boolean;
    storage: boolean;
  };
}

export interface MasterRegistry {
  id: string;
  tenantId: string;
  type: string;
  name: string;
  data: any;
}

export interface Product {
  id: string;
  /** New product documents are always SELLABLE; optional for historical rows. */
  inventoryClass?: 'SELLABLE';
  tenantId: string;
  productId: string;
  sku: string;
  name: string;
  category: string;
  costPricePerPack: number;
  sellingPricePerUnit: number;
  taxExempt: boolean;
  taxRate: number;
  genericName?: string;
  dosageForm?: string;
  strength?: string;
  therapeuticClass?: string;
  routeOfAdministration?: string;
  releaseHandlingDetails?: string;
  prescriptionCategory?: string;
  countryOfManufacture?: string;
  ndaRegistrationNumber?: string;
  vatClassification?: 'Standard Rated' | 'Zero-Rated' | 'Exempt';
  vatPercentage?: number;
  unitsPerPack: number;
  unit: string;
  baseUnit: string;
  unitsPerStrip?: number;
  volumeWeight?: number;
  volumeWeightUnit?: string;
  volumeInMl?: number;
  manufacturingCompany?: string;
  manufacturer?: string;
  unitOfSell?: string;
  stock?: number;
  quantityInStock?: number;
}

export interface ProductBatch {
  id: string;
  tenantId: string;
  productId: string;
  branchId: string;
  quantity: number;
  expiryDate: string;
  batchNumber: string;
  purchasePrice: number;
  sellingPrice: number;
  supplier?: string;
  supplierName?: string;
  batch_status: 'active' | 'quarantined' | 'expired' | 'in_transit';
  lastUpdated?: string;
  sourceType?: 'procurement' | 'transfer' | 'manual_grn' | 'opening_stock';
  openingStockSessionId?: string;
  openingStockLineIndex?: number;
}

export type OpeningStockStatus =
  | 'draft'
  | 'submitted'
  | 'returned'
  | 'rejected'
  | 'ceo_approved'
  | 'awaiting_receipt'
  | 'fully_accepted'
  | 'closed_with_queries';

export interface OpeningStockLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  unitCost: number;
  sellingPrice: number;
  acceptedQuantity?: number;
  queriedQuantity?: number;
  queryReason?: string;
}

export interface OpeningStockSession {
  id: string;
  tenantId: string;
  branchId: string;
  branchName: string;
  reference: string;
  effectiveDate: string;
  reason: string;
  evidenceReference: string;
  status: OpeningStockStatus;
  lines: OpeningStockLine[];
  totalQuantity: number;
  totalValue: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: string;
  approvalNote?: string;
  releasedBy?: string;
  releasedByName?: string;
  releasedAt?: string;
  receivedBy?: string;
  receivedByName?: string;
  receivedAt?: string;
  receiptResults?: Array<{
    lineId: string;
    acceptedQuantity: number;
    queriedQuantity: number;
    queryReason?: string;
  }>;
  rejectionReason?: string;
}

export interface InventoryMovement {
  id: string;
  tenantId: string;
  branchId: string;
  productId: string;
  batchId: string;
  timestamp: string;
  reference: string; // receipt, invoice number in/out, adjustment id
  movementClass: 'sale' | 'transfer out' | 'transfer in' | 'adjustment' | 'opening_stock';
  class?: string; // for backward compatibility
  type?: 'in' | 'out';
  initiator: string; // name
  initiatorId?: string;
  receiver: string; // name (unclassified for walkins, branch name for transfers)
  receiverId?: string;
  amount: number; // quantity moved
  amountAttached: number; // cost or selling price
  batchNumber?: string;
  notes?: string;
}

export interface InventoryMovementEvent {
  id?: string;
  tenantId: string;
  branchId: string;
  productId: string;

  eventId: string;
  eventType:
    | 'SALE'
    | 'DISPENSING'
    | 'SALE_REVERSAL'
    | 'RETURN_TO_STOCK'
    | 'TRANSFER_IN'
    | 'TRANSFER_OUT'
    | 'WRITE_OFF'
    | 'EXPIRY'
    | 'DAMAGE'
    | 'POSITIVE_ADJUSTMENT'
    | 'NEGATIVE_ADJUSTMENT'
    | 'STOCKOUT_START'
    | 'STOCKOUT_END';

  quantityDeltaBaseUnits: number;
  consumptionDeltaBaseUnits: number;

  isExceptional: boolean;
  exceptionalReason: string | null;

  sourceCollection: string;
  sourceDocumentId: string;
  sourceLineId: string | null;
  reversalOfEventId: string | null;

  effectiveAt: any; // Firestore Timestamp
  dateKey: string;
  valuationUnitCostUGX?: number;
  valuationReference?: string;

  createdBy: string;
  createdAt: any; // Firestore Timestamp
}

export interface BranchConsumptionDaily {
  id?: string;
  tenantId: string;
  branchId: string;
  productId: string;
  dateKey: string; // YYYY-MM-DD

  baseUnitId?: string;
  baseUnitName?: string;

  openingUsableStock: number | null;
  closingUsableStock: number | null;

  ordinaryUnitsSold: number;
  ordinaryUnitsDispensed: number;
  unitsReturnedToStock: number;

  unitsTransferredIn: number;
  unitsTransferredOut: number;

  unitsWrittenOff: number;
  positiveAdjustments: number;
  negativeAdjustments: number;

  exceptionalUnits: number;
  validConsumptionUnits: number;

  transactionCount: number;
  consumptionTransactionCount: number;

  operatingMinutes: number | null;
  inStockMinutes: number | null;
  stockoutMinutes: number | null;
  wasStockedAllDay: boolean | null;

  firstStockoutAt: any | null; // Firestore Timestamp
  lastRestockedAt: any | null; // Firestore Timestamp

  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
  aggregationVersion: number;
}


export interface OperationalInventory {
  id: string;
  tenantId: string;
  branchId: string;
  /** Tenant-wide identity shared by HQ and branch location records. */
  masterItemId?: string;
  /** New operational master rows explicitly declare their business stream. */
  inventoryClass?: 'OPERATIONAL';
  operationalType?: 'CONSUMABLE_OPERATIONAL' | 'FIXED_ASSET';
  type: 'fixed' | 'non-fixed';
  name: string;
  category?: string;
  sku?: string;
  description?: string;
  condition?: string;
  status?: string;
  unitPerPack: number;
  costPerPack: number;
  unitOfIssue: string;
  supplier: string;
  quantityInStock: number;
  uniqueId?: string;
  purchaseDate?: string;
  cost?: number;
  utilizationTime?: number;
}

export interface OperationalInventoryMaster {
  identityClaimId?: string;
  id: string;
  tenantId: string;
  inventoryClass: 'OPERATIONAL';
  operationalType: 'CONSUMABLE_OPERATIONAL' | 'FIXED_ASSET';
  type: 'fixed' | 'non-fixed';
  name: string;
  category?: string;
  uniqueId: string;
  sku?: string;
  unitPerPack: number;
  unitOfIssue: string;
  description?: string;
  supplier?: string;
  hqLocationItemId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalInventoryUsage {
  id: string;
  tenantId: string;
  branchId: string;
  inventoryId: string;
  inventoryClass?: 'OPERATIONAL';
  operationalType?: 'CONSUMABLE_OPERATIONAL';
  itemName?: string;
  issuedAmount: number;
  unitOfIssue?: string;
  unitCostUGX?: number;
  cost: number;
  timestamp: string;
  period: string;
  department?: string;
  recipient?: string;
  purpose?: string;
  reference?: string;
  remainingStock?: number;
  movementId?: string;
  idempotencyKey?: string;
  requestPayloadKey?: string;
  staffId?: string;
  staffName?: string;
}

export interface OperationalInventoryMovement {
  id: string;
  tenantId: string;
  inventoryClass: 'OPERATIONAL';
  itemId: string;
  masterItemId?: string;
  itemName: string;
  locationId: string;
  branchId: string;
  movementType: 'RECEIPT' | 'DISPATCH' | 'RETURN' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'USAGE' | 'ADJUSTMENT' | 'WRITE_OFF';
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCostUGX: number;
  totalValueUGX: number;
  reference: string;
  reason?: string;
  idempotencyKey: string;
  actorId: string;
  actorName?: string;
  sourceTransactionId?: string;
  sourceLineId?: string;
  createdAt: any;
}

export type OperationalTransferStatus = 'draft' | 'dispatching' | 'dispatched' | 'partially_received' | 'received' | 'queried';

export interface OperationalTransfer {
  deliveryRoute?: 'DIRECT_BRANCH' | 'VIA_HQ';
  id: string;
  tenantId: string;
  inventoryClass: 'OPERATIONAL';
  transferNumber: string;
  sourceLocationId: string;
  sourceBranchId: string;
  destinationBranchId: string;
  transferType?: 'ORDER_FULFILLMENT' | 'HQ_DIRECT' | 'BRANCH_RETURN';
  returnReason?: string;
  receiptMovementId?: string;
  requestPayloadKey?: string;
  destinationBranchName?: string;
  sourceOrderId?: string;
  sourceOrderNumber?: string;
  fulfillmentSource?: 'HQ_OPERATIONAL' | 'EXTERNAL_SUPPLIER' | 'HQ_DIRECT' | 'BRANCH_RETURN';
  remainingExternalPacks?: number;
  status: OperationalTransferStatus;
  expectedLineCount: number;
  totalValueUGX: number;
  dispatchedBy: string;
  dispatchedByName?: string;
  dispatchedAt?: string;
  receivedBy?: string;
  receivedByName?: string;
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalTransferLine {
  id: string;
  tenantId: string;
  inventoryClass: 'OPERATIONAL';
  transferId: string;
  destinationBranchId: string;
  masterItemId: string;
  sourceItemId: string;
  destinationItemId: string;
  itemName: string;
  sourceOrderLineId?: string;
  quantityDispatched: number;
  quantityAccepted?: number;
  quantityQueried?: number;
  unitOfIssue: string;
  unitCostUGX: number;
  totalValueUGX: number;
  dispatchMovementId: string;
  receiptMovementId: string;
  status: 'prepared' | 'dispatched' | 'received' | 'queried';
  queryReason?: string;
  dispatchedBy?: string;
  dispatchedAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalInventoryMaintenance {
  id: string;
  tenantId: string;
  branchId: string;
  inventoryId: string;
  date: string;
  cost: number;
  description: string;
  staffId?: string;
  staffName?: string;
}

export interface Sale {
  eodShift?: PosShiftAttribution; // Captured from saved branch Settings at checkout. No historical inference.
  id: string;
  tenantId: string;
  branchId: string;
  receiptNumber: string;
  timestamp: string;
  items: SaleItem[];
  subtotal: number;
  tax: number;
  taxAmount?: number;
  discountAmount?: number;
  discountPercentage?: number;
  total: number;
  totalAmount?: number;
  paymentMethod: string;
  secondaryPaymentMethod?: string;
  secondaryAmount?: number;
  welfareAmount?: number;
  welfareBeneficiaryIsStaff?: boolean;
  welfarePostingStatus?: 'pending' | 'posted' | 'reversed' | 'not_applicable';
  welfarePostingId?: string;
  welfarePostingAmount?: number;
  welfarePostingUpdatedAt?: unknown;
  sourceQuotationId?: string;
  quotationConversionStatus?: 'pending' | 'converted' | 'not_applicable';
  quotationConvertedAt?: string;
  cashierId: string;
  clientId?: string;
  customerId?: string;
  patientId?: string;
  patientName?: string;
  institutionId?: string;
  institutionName?: string;
  prescriberId?: string;
  prescriberName?: string;
  status: 'completed' | 'voided' | 'returned' | 'active';
  context?: SaleContext;
  servedBy?: string;
  isExceptionalConsumption?: boolean;
  exceptionalConsumptionReason?: string | null;
  inventoryPosted?: boolean;
  inventoryPostedAt?: unknown;
  engineVersion?: number;
  integrityVersion?: number;
  checkoutAttemptId?: string;
  checkoutIntentFingerprint?: string;
  canonicalPaymentId?: string;
  transactionOutboxEventId?: string;
  actualSaleCost?: number;
  revisionId?: string;
  revisionRequestId?: string;
  revisionLifecycle?: string;
  revisionLocked?: boolean;
  revisionRequestedBy?: string;
  revisionRequestedByName?: string;
  revisionReason?: string;
  revisionRequestedAt?: unknown;
  revisionCompletedAt?: unknown;
  revisionRecordedAt?: string;
  originalSellerId?: string;
  pendingReplacementSaleId?: string;
  supersededBySaleId?: string;
  supersededByReceiptNumber?: string;
  isRevisionReplacement?: boolean;
  revisionSequence?: number;
  revisionOfSaleId?: string;
  originalReceiptNumber?: string;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
}

export interface SaleItem {
  lineId?: string;
  productId: string;
  batchId: string;
  name: string;
  productName?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  subtotal?: number;
  costPrice?: number;
  isService?: boolean;
  batchNumber?: string;
  expiryDate?: string;
  tierCode?: 'unit' | 'strip' | 'pack';
  tierLabel?: string;
  tierMultiplier?: number;
  commercialQuantity?: number;
  baseQuantity?: number;
  configuredPrice?: number;
  actualUnitPrice?: number;
  priceSource?: string;
  discountStatus?: string;
  taxStatus?: string;
  actualLineCost?: number;
  lineTotal?: number;
  dosageFormSnapshot?: string;
  sourceQuotationLineId?: string;
  batchAllocations?: Array<{ batchId: string; batchNumber: string; expiryDate?: string; baseQuantity: number; costPerBaseUnit: number }>;
}


export type SaleContext = string;

export type PaymentMethodType =
  | 'cash'
  | 'momo'
  | 'mtn_momo'
  | 'airtel'
  | 'airtel_money'
  | 'card'
  | 'credit'
  | 'institutional_credit'
  | 'insurance'
  | 'staff_welfare';

export interface SaleRevision {
  id: string;
  saleId: string;
  tenantId?: string;
  timestamp: string;
  revisedBy: string;
  reason: string;
  beforeJson: string;
  afterJson: string;
}

export interface Client {
  id: string;
  patient_code?: string;
  tenantId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  type: 'individual' | 'institution';
  creditLimit?: number;
  balance?: number;
  // CRM Marketing Extensions (M3 Update)
  sms_opt_in?: boolean;
  sms_opt_in_date?: string;
  sms_opt_in_logged_by?: string;
  preferred_channel?: 'SMS' | 'WhatsApp' | 'None';
  segment_tags?: string[];
  next_refill_due_date?: string;
  referred_by_activity?: string;
  referred_by_kol_id?: string;
  loyalty_points?: number;
}

export interface InstitutionRegistry {
  id: string;
  institution_code?: string;
  tenantId: string;
  name: string;
  type: string;
  contactPerson: string;
  phone: string;
  email: string;
  tin?: string;
  whtExempt?: boolean;
  discountRate?: number;
  inventoryCapabilities?: ('DRUGS' | 'COSMETICS' | 'CONSUMABLES' | 'DEVICES' | 'NON_SELLABLE_OPERATIONAL')[];
}

export interface Prescriber {
  id: string;
  prescriber_code?: string;
  tenantId: string;
  name: string;
  licenseNumber: string;
  facility: string;
  // Prescriber Rewards & KOL Layer (Pillar 4 & Pillar 6)
  isEnrolledInRewardProgram?: boolean;
  isKOL?: boolean;
  keyOpinionLeaderCategory?: 'Doctor' | 'Health Influencer' | 'Community Leader' | 'Corporate HR' | 'Other';
  contactDetails?: string;
  associatedInstitution?: string;
  monthlyPrescriptions?: number;
}

export interface FinanceLedger {
  id: string;
  tenantId: string;
  branch_id: string;
  transaction_date: string;
  entry_type: 'debit' | 'credit';
  account_category: string;
  account_name: string;
  amount_ugx: number;
  description: string;
  reference_id: string;
  reference_type: string;
  logged_by: string;
  created_at: string;
}

export interface EODReconciliation {
  id: string;
  tenantId: string;
  branch_id: string;
  reconciliation_date: string; // Canonical business date (Africa/Kampala).
  shift_id?: string; // Absent on historical whole-day reconciliations.
  shift_name?: string;
  shift_start?: string;
  shift_end?: string;
  cashier_id: string;
  
  cash_expected: number;
  cash_actual: number;
  cash_variance: number;

  momo_expected: number;
  momo_actual: number;
  momo_variance: number;

  airtel_expected: number;
  airtel_actual: number;
  airtel_variance: number;

  card_expected: number;
  card_actual: number;
  card_variance: number;

  insurance_expected: number;
  insurance_actual: number;
  insurance_variance: number;

  institutional_credit_expected: number;
  institutional_credit_actual: number;
  institutional_credit_variance: number;

  staff_welfare_expected: number;
  staff_welfare_actual: number;
  staff_welfare_variance: number;

  total_expected: number;
  total_actual: number;
  total_variance: number;

  variance_reason?: string;
  logged_by?: string;
  created_at?: string;
  status: 'draft' | 'submitted' | 'verified' | 'flagged' | 'Pending' | 'Approved' | 'Rejected';
}

export interface BranchExpense {
  id: string;
  tenantId: string;
  branch_id: string;
  expense_date: string;
  category: string;
  amount_ugx: number;
  description: string;
  issued_to?: string;
  recipient_type?: 'staff' | 'external';
  recipient_staff_id?: string;
  recipient_staff_code?: string;
  payment_method?: 'Cash' | 'Petty Cash' | 'Bank' | string;
  logged_by?: string;
  created_at?: string;
  cashPaymentVersion?: 1;
  status: 'pending' | 'approved' | 'rejected' | 'Pending' | 'Approved' | 'Rejected' | 'paid';
}

export interface CashRequisition {
  id: string;
  tenantId: string;
  branch_id: string;
  requisition_date: string;
  amount_requested: number;
  status: 'pending' | 'approved' | 'rejected' | 'disbursed';
}

export interface CreditReceivable {
  id: string;
  tenantId: string;
  receipt_id: string;
  client_id?: string;
  client_name?: string;
  institution_id?: string;
  amount_ugx: number;
  outstanding_ugx: number;
  status: 'outstanding' | 'partial' | 'paid' | 'defaulted' | 'reversed' | 'voided';
  branch_id?: string;
  due_date?: string | null;
  invoice_number?: string;
  lastSettlementId?: string;
  refundDueUGX?: number;
  created_at?: string;
}

export interface SupplierPayable {
  id: string;
  tenantId: string;
  supplier_id: string;
  supplier_name?: string;
  amount_ugx: number;
  outstanding_ugx?: number;
  status: 'pending' | 'paid';
  due_date?: string;
  notes?: string;
  created_at?: string;
}

export interface ManagementExpense {
  id: string;
  tenantId: string;
  date: string;
  expense_date?: string;
  category: string;
  amount: number;
  amount_ugx?: number;
  status?: string;
  created_at?: string;
  logged_by?: string;
  description?: string;
  department?: string;
}

export interface ProcurementInvoice {
  id: string;
  tenantId: string;
  branch_id: string;
  branch_name?: string;
  supplier_id: string;
  supplier_name: string;
  invoice_number: string;
  grn_number?: string;
  invoice_date: string;
  due_date: string;
  amount: number;
  total_amount_ugx: number;
  paid_amount_ugx: number;
  status: 'Paid' | 'Credit' | 'Partial' | 'pending';
  created_at: string;
}

export interface MarketingCampaign {
  id: string;
  tenantId: string;
  name: string;
  type: string;
  category?: 'Digital Content' | 'Media' | 'Events and Partnerships' | 'Prescriber Engagement' | 'Client Programme' | 'Seminars' | 'Print' | 'Community Outreach';
  description?: string;
  startDate: string;
  endDate: string;
  start_date?: string;
  end_date?: string;
  status: string; // 'planned' | 'active' | 'completed' | 'cancelled'
  responsible_staff?: string;
  budget: number;
  actualCost?: number;
  actual_cost?: number;
  costCategory?: string;
  cost_category?: string;
  roi: number;
  impact_metrics?: {
    social_reach?: number;
    attendance?: number;
    new_clients?: number;
    estimated_audience?: number;
    prescriptions_referred?: number;
    points_redemptions?: number;
    revenue_referred?: number;
  };
  community_area?: string; // Geographic Area Name
  tagged_product_ids?: string[];
  dispensed_products?: { productId: string; quantity: number }[]; // For Community Outreach linked items
}

export interface CustomerFeedback {
  id: string;
  tenantId: string;
  clientId?: string;
  client_id?: string;
  patient_name?: string;
  patientName?: string;
  rating: number; // 1-5 stars
  comments?: string;
  comment?: string;
  date: string;
  npsScore?: 'Yes' | 'Neutral' | 'No';
  feedbackSource?: 'Internal POS' | 'External Google' | 'External Facebook' | 'External Other';
  reviewResponse?: string;
}

// Pillar 2 (Consent & Nudges) Message Interfaces
export interface HealthMessage {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  targetSegmentTags: string[];
  plannedSendDate: string;
  status: 'Draft' | 'Approved' | 'Sent';
  createdBy?: string;
}

export interface MessageQueueItem {
  id: string;
  tenantId: string;
  recipientName: string;
  clientId: string;
  channel: 'SMS' | 'WhatsApp' | 'None';
  messagePreview: string;
  scheduledDate: string;
  status: 'Pending' | 'Sent' | 'Delivered' | 'Failed' | 'Opted Out';
}

// Pillar 3 Loyalty structures
export interface PharmPointsSettings {
  id: string;
  tenantId: string;
  earningRatio: number; // Default 1000 UGX = 1 point
  redemptionValue: number; // Default 1 point = 10 UGX
  minimumRedemptionThreshold: number; // Default 50 points
  maximumRedemptionCapPercent: number; // Default 20%
  pointsExpiryPeriodMonths: number; // Default 24 months
  refillReminderBufferDays: number; // Default 3 days
}

export interface PharmPointsTransaction {
  id: string;
  tenantId: string;
  clientId: string;
  clientName: string;
  type: 'earn' | 'redeem' | 'expire';
  points: number;
  equivalentUgx: number;
  receiptNumber?: string;
  date: string;
}

export interface PlatformAuditLog {
  id: string;
  userId: string;
  action: string;
  timestamp: string;
}

export interface StockOrder {
  operational_delivery_route?: 'DIRECT_BRANCH' | 'VIA_HQ';
  last_grn_id?: string;
  id: string;
  tenantId: string;
  /** Optional only for backward compatibility with historical orders. */
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  order_number: string;
  requesting_branch_id: string;
  requesting_branch_name?: string;
  order_type: 'monthly' | 'weekly' | 'emergency';
  category: 'sellable_non_cosmetic' | 'sellable_cosmetic' | 'non_sellable';
  generation_method: 'manual' | 'auto_generated';
  status: 'draft' | 'submitted' | 'in_triage' | 'sourcing' | 'awaiting_finance_approval' | 'approved' | 'ready_for_dispatch' | 'dispatched' | 'fully_received' | 'closed';
  total_order_value_ugx: number;
  is_emergency: boolean;
  created_at: string;
  created_by: string;
  submitted_at?: string;
  approved_at?: string;
  approved_by?: string;
  approval_audit_id?: string;
  grn_id?: string;
  sellableGrnSave?: { next: number; steps: number };
  approvalSave?: {
    next: number;
    audit: { initiatedBy: string };
    writes: unknown[];
    result: { approvedTotalUGX: number; addedCount: number; unsuppliedCount: number };
  };
  notes?: string;
}

export interface StockOrderLine {
  operational_delivery_route?: 'DIRECT_BRANCH' | 'VIA_HQ';
  operational_received_value_ugx?: number;
  operational_last_grn_line_id?: string;
  id: string;
  tenantId: string;
  /** Optional only for backward compatibility with historical order lines. */
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  /** Tenant-wide Operational item identity; product_id remains the source location record for legacy readers. */
  masterItemId?: string;
  order_id: string;
  product_id: string;
  product_name: string;
  qty_ordered: number;
  qty_supplied?: number;
  qty_received?: number;
  qty_received_units?: number;
  grn_ids?: string[];
  unit_cost_ugx: number;
  quoted_price_ugx?: number;
  line_total_ugx: number;
  line_status: 'pending' | 'sourcing' | 'unsupplied' | 'awaiting_finance_approval' | 'approved' | 'ready_for_dispatch' | 'dispatched' | 'received' | 'queried' | 'deferred' | 'rejected';
  supplier_id?: string;
  supplier_name?: string;
  supplier_type?: 'external' | 'internal_hq' | 'internal_warehouse';
  original_qty?: number;
  splitFromLineId?: string;
  internal_fulfillment_transfer_id?: string;
  internal_fulfilled_packs?: number;
  internal_fulfilled_units?: number;
  operational_external_transfer_id?: string;
  notes?: string;
  isOperational?: boolean;
}

export interface GRNRecord {
  id: string;
  tenantId: string;
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  operationalType?: 'CONSUMABLE_OPERATIONAL' | 'FIXED_ASSET';
  grn_number: string;
  order_id?: string;
  supplier_id: string;
  supplier_name?: string;
  invoice_number?: string;
  invoice_date?: string;
  destination_store_id?: string;
  financial_posting_status?: string;
  receivedAt: string;
  receivedBy: string;
  status: 'draft' | 'posting' | 'completed' | 'verified';
  payment_type?: 'cash' | 'credit';
  payment_status?: 'pending' | 'paid';
  total_value_ugx: number;
  inputVat?: number;
  whtAmount?: number;
  items?: GRNLine[];
  itemCount?: number;
  notes?: string;
}

export interface GRNLine {
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  operationalType?: 'CONSUMABLE_OPERATIONAL' | 'FIXED_ASSET';
  masterItemId?: string;
  product_id: string;
  product_name: string;
  qty_ordered: number;
  qty_received: number;
  qty_received_units?: number;
  unit_cost_ugx: number;
  total_cost_ugx: number;
  unit_cost_issue_ugx?: number;
  batch_number?: string;
  expiry_date?: string;
  status: 'received' | 'queried';
  query_reason?: string;
}

export interface UnsuppliedLine {
  approval_audit_id?: string;
  staged_central_grn?: boolean;
  id: string;
  tenantId: string;
  order_id: string;
  original_line_id?: string;
  product_id: string;
  product_name: string;
  qty_unsupplied: number;
  reason: string;
  status: 'pending' | 'deferred' | 're-ordered';
  deferred_reason?: string;
  createdAt: string;
}

export interface CreditLedgerEntry {
  id: string;
  tenantId: string;
  supplier_id: string;
  supplier_name: string;
  amount_ugx: number;
  reference_type: 'GRN' | 'Payment';
  reference_id: string;
  date: string;
  status: 'pending' | 'reconciled';
  notes?: string;
}

export interface TransferInvoice {
  id: string;
  receiptSelections?: Record<string, { accepted: number; queried: number; reason: string }>;
  tenantId: string;
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  transfer_number: string;
  source_branch_id: string;
  source_branch_name?: string;
  destination_branch_id: string;
  destination_branch_name?: string;
  transfer_type: 'branch_to_branch' | 'central_to_branch' | 'branch_to_central' | 'query_return' | 'procurement_grn';
  status: 'draft' | 'ready_for_dispatch' | 'dispatched' | 'receiving' | 'received' | 'cancelled' | 'fully_accepted' | 'queried';
  dispatched_by?: string;
  dispatched_by_name?: string;
  dispatched_at?: string;
  received_by?: string;
  received_by_name?: string;
  received_at?: string;
  total_value_ugx: number;
  notes?: string;
  items: TransferInvoiceLine[];
}

export interface TransferInvoiceLine {
  id: string;
  tenantId: string;
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
  transfer_id: string;
  product_id: string;
  product_name: string;
  qty_dispatched: number;
  qty_received?: number;
  qty_accepted?: number;
  qty_queried?: number;
  query_reason?: string;
  line_status?: 'ready_for_dispatch' | 'dispatched' | 'received' | 'returned';
  unit_cost_ugx: number;
  total_cost_ugx: number;
  batch_number?: string;
  expiry_date?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface WelfareRecord {
  id: string;
  tenantId: string;
  staffId: string;
  type: string;
  amount: number;
}

export interface CSRProject {
  id: string;
  tenantId: string;
  name: string;
  budget: number;
}

export interface AdvanceRequest {
  id: string;
  tenantId: string;
  staffId: string;
  staff_id?: string;
  staff_name?: string;
  amount: number;
  amount_requested?: number;
  amountRequested?: number;
  status: string;
  created_at?: string;
  reason?: string;
  repaymentMethod?: string;
  repayment_period_months?: number;
  hr_approval_status?: string;
  ceo_approval_status?: string;
  submittedAt?: string;
}

export interface AppraisalScore {
  id: string;
  staffId: string;
  score: number;
  period: string;
  date?: string;
}

export interface Appraisal {
  id: string;
  staffId: string;
  staffName?: string;
  date: string;
  branchId?: string;
  tenantId?: string;
  theoreticalScore?: number;
  practiceScore?: number;
  cmePoints?: number;
  overallScore?: number;
  ratingBand?: string;
  strengths?: string | string[];
  improvements?: string | string[];
  goals?: string | string[];
  appraiserName?: string;
  appraisedByUserId?: string;
  appraisedByName?: string;
  appraisedByRole?: string;
  appraisedByBranchId?: string;
  appraisedByDepartment?: string;
  appraisedAt?: string;
  lastUpdatedByUserId?: string;
  lastUpdatedByName?: string;
  lastUpdatedByRole?: string;
  lastUpdatedAt?: string;
  status?: string;
  period?: string; // 'Q1', 'Q2', 'Q3', 'Q4', 'Annual'
  year?: string; // e.g., '2026'
  cmeMaxPoints?: number; // 98 (quarterly) or 390 (annual)
  cmePercentage?: number;
  hrRecommendedAction?: string; // 'Bonus' | 'Promotion' | 'Recognition' | etc.
  managerLoggedBy?: string;
  managerLoggedAt?: string;
  qaLoggedBy?: string;
  qaLoggedAt?: string;
  cappedThresholdAlert?: boolean;
}

export interface CMERecord {
  id: string;
  staffId: string;
  topic: string;
  date: string;
}

export interface CMESession {
  id: string;
  topic: string;
  date: string;
  branchId?: string;
  tenantId?: string;
  presenter?: string;
  durationMinutes?: number;
  cmeId?: string;
  presenterType?: string;
  sessionType?: string;
  attendees?: string[];
  attendancePoints?: number;
  presenterPoints?: number;
  notes?: string;
  status?: string;
  venue?: string;
  uploadedMaterials?: string[];
  attendeeScores?: {
    staffId: string;
    staffName: string;
    role: string;
    basePoints: number;
    punctualityPoints: number;
    engagementPoints: number;
    totalPoints: number;
    punctualityTier: string;
    engagement: boolean;
    isPresenter: boolean;
  }[];
}

export interface LeaveRequest {
  id: string;
  tenantId: string;
  staffId: string;
  staff_id?: string;
  staff_name?: string;
  startDate: string;
  endDate: string;
  start_date?: string;
  end_date?: string;
  status: string;
  created_at?: string;
  leave_type?: string;
  total_days?: number;
  reason?: string;
  attachment_url?: string;
  hr_approval_status?: string;
  ceo_approval_status?: string;
}

export interface Payslip {
  payrollVersion?:number; batchId?:string; payrollReference?:string; revision?:number; paidUGX?:number; status?:string;
  id: string;
  tenantId?: string;
  staffId: string;
  month: string;
  year: number;
  pdfUrl?: string;
  netPayable: number;
  basePay: number;
  deductions: number;
}

export interface AttendanceRecord {
  verificationStatus?:string; verifiedBy?:string | null; verifiedAt?:any;
  id: string;
  staffId: string;
  tenantId?: string;
  date: string;
  status: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  hours_worked?: number;
  branch_id?: string;
  staff_name?: string;
}

export interface DisciplinaryIncident {
  id: string;
  tenantId?: string;
  staffId: string;
  category?: string;
  date: string;
  incident_type?: string;
  description?: string;
  action_taken?: string;
  status?: 'open' | 'resolved' | 'appealed' | string;
  severity?: 'low' | 'medium' | 'high' | 'critical' | string;
  reportedByUserId?: string;
  reportedByName?: string;
  reportedByRole?: string;
  reportedAt?: string;
  reportedFromBranchId?: string;
  reportedFromDepartment?: string;
  followUpStatus?: string;
}

export interface HiringApplication {
  id: string;
  tenantId?: string;
  full_name: string;
  fullName?: string; // compatible
  email: string;
  phone: string;
  position_applied: string;
  position_applied_for?: string; // compatible
  applied_at: string;
  status: string; // 'applied' | 'theoretical_scheduled' | 'theoretical_completed' | 'oral_scheduled' | 'oral_completed' | 'practical_scheduled' | 'practical_completed' | 'recommended_training' | 'training_accepted' | 'hired' | 'rejected'
  education_level?: string;
  experience_years?: number;
  
  // Marks and Timetables
  theory_score?: number | null;
  theory_date?: string | null;
  oral_score?: number | null;
  oral_date?: string | null;
  practical_score?: number | null;
  practical_date?: string | null;
  practical_assessed_by_user_id?: string;
  practical_assessed_by_name?: string;
  practical_assessed_by_role?: string;
  practical_assessed_at?: string;
  practical_assessed_branch_id?: string;

  // Trainee appraisals & assessments
  week4_appraisal_score?: number | null;
  week4_theory_score?: number | null;
  week4_assessment_date?: string | null;
  week4_assessed_by_user_id?: string;
  week4_assessed_by_name?: string;
  week4_assessed_by_role?: string;
  week4_assessed_at?: string;
  
  week8_appraisal_score?: number | null;
  week8_theory_score?: number | null;
  week8_assessment_date?: string | null;
  week8_assessed_by_user_id?: string;
  week8_assessed_by_name?: string;
  week8_assessed_by_role?: string;
  week8_assessed_at?: string;
  
  week12_appraisal_score?: number | null;
  week12_theory_score?: number | null;
  week12_assessment_date?: string | null;
  week12_assessed_by_user_id?: string;
  week12_assessed_by_name?: string;
  week12_assessed_by_role?: string;
  week12_assessed_at?: string;
  training_assessment_last_by_user_id?: string;
  training_assessment_last_by_name?: string;
  training_assessment_last_by_role?: string;
  training_assessment_last_at?: string;
  
  training_recommended_date?: string | null;
  training_accepted_date?: string | null;
  training_completed_date?: string | null;
}

export interface TheoryTest {
  id: string;
  applicationId: string;
  score: number;
  date?: string;
  result?: string;
}

export interface OralInterview {
  id: string;
  applicationId: string;
  score: number;
  rating?: number;
  outcome?: string;
}

export interface PracticalAssessment {
  id: string;
  applicationId: string;
  status: string;
  score?: number;
  result?: string;
}

export interface PettyCashLedger {
  accountDocumentId?: string;
  id: string;
  tenantId: string;
  date: string;
  amount: number;
  source: string;
  reference_number: string;
  type: 'incoming' | 'outgoing';
  branch_id?: string;
  logged_by: string;
  created_at: string;
}

export interface PettyCashRequisition {
  id: string;
  tenantId: string;
  branch_id: string;
  branch_name: string;
  requisition_date: string;
  amount_requested: number;
  fundingPurpose?: 'welfare_funding_v1';
  logged_by?: string;
  recipient_uid?: string;
  reference_number?: string;
  reason: string;
  status: 'pending' | 'finance_approved' | 'ceo_approved' | 'approved' | 'rejected' | 'issued' | 'received';
  finance_approval_by?: string;
  finance_approval_at?: string;
  ceo_approval_by?: string;
  ceo_approval_at?: string;
  disbursed_at?: string;
  disbursed_by?: string;
}

export interface PettyCashIssue {
  id: string;
  tenantId: string;
  requisition_id: string;
  branch_id: string;
  branch_name: string;
  amount: number;
  fundingPurpose?: 'welfare_funding_v1';
  recipient_uid?: string;
  issue_date: string;
  reference_number: string;
  status: 'pending' | 'completed' | 'received';
  issued_by: string;
  issued_at: string;
  received_by?: string;
  received_at?: string;
  notes?: string;
}

export interface BranchPettyCashExpense {
  id: string;
  tenantId: string;
  branch_id: string;
  date: string;
  category: string;
  amount: number;
  description: string;
  logged_by: string;
  created_at: string;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  amount: number;
}

export interface MaintenanceLog {
  id: string;
  vehicleId: string;
  cost: number;
}

export interface TrafficFineLog {
  id: string;
  vehicleId: string;
  amount: number;
}

export interface Trip {
  id: string;
  vehicleId: string;
  status: string;
}

export interface TripLeg {
  id: string;
  tripId: string;
}

export interface Vehicle {
  id: string;
  name: string;
  numberPlate: string;
}

export interface CleaningTask {
  id: string;
  name: string;
  branchId?: string;
  taskName?: string;
  frequency?: string;
  responsibleRole?: string;
}

export interface CleaningLogEntry {
  id: string;
  taskId: string;
  taskName?: string;
  date: string;
  branchId?: string;
  dateCompleted?: string;
  timeCompleted?: string;
  tenantId?: string;
  completedBy?: string;
  status?: string;
  notes?: string;
}

export interface ControlledDrugEntry {
  id: string;
  productId: string;
  branchId?: string;
  timestamp?: string;
  tenantId?: string;
  transactionRef?: string;
  drugName?: string;
  dosageForm?: string;
  strength?: string;
  batchNumber?: string;
  quantity?: number;
  runningBalance?: number;
  entryType?: 'In' | 'Out';
  reasonCode?: string;
  authorisedBy?: string;
  movementId?: string;
}

export interface ExpiryLogEntry {
  id: string;
  productId: string;
  branchId?: string;
  expiryDate?: string;
  productName?: string;
  batchNumber?: string;
  sohUnits?: number;
}

export interface QuarantineLogEntry {
  id: string;
  productId: string;
  branchId?: string;
  dateQuarantined?: string;
  tenantId?: string;
  quarantineId?: string;
  productName?: string;
  batchNumber?: string;
  quantity?: number;
  reason?: string;
  quarantinedBy?: string;
  notes?: string;
  currentLocation?: string;
  status?: string;
}

export interface PremisesLicense {
  id: string;
  name: string;
  branchId?: string;
  expiryDate?: string;
  tenantId?: string;
  issuingAuthority?: string;
  licenseType?: string;
  licenseNumber?: string;
  status?: string;
}

export interface PersonnelLicense {
  id: string;
  staffId: string;
  expiryDate?: string;
  tenantId?: string;
  staffName?: string;
  licenseType?: string;
  licenseNumber?: string;
  status?: string;
}

export interface Recall {
  id: string;
  productId: string;
  dateInitiated?: string;
  tenantId?: string;
  productName?: string;
  batchNumber?: string;
  quantityAffected?: number;
  recallId?: string;
  totalCost?: number;
  recallType?: string;
  recallClass?: string;
  source?: string;
  reason?: string;
  costPerUnit?: number;
  initiatedBy?: string;
  status?: string;
  retentionUntil?: string;
}

export interface RoomTempLogEntry {
  id: string;
  date: string;
  branchId?: string;
  time?: string;
  tenantId?: string;
  location?: string;
  temperature?: number;
  humidity?: number;
  recordedBy?: string;
  notes?: string;
  isOutOfRange?: boolean;
}

export interface FridgeTempLogEntry {
  id: string;
  date: string;
  branchId?: string;
  tenantId?: string;
  readingPeriod?: string;
  fridgeId?: string;
  temperature?: number;
  humidity?: number;
  recordedBy?: string;
  notes?: string;
  isOutOfRange?: boolean;
  excursionProtocolTriggered?: boolean;
  affectedProductsConfirmed?: boolean;
}

export interface BillableService {
  tenantId?: string;
  id: string;
  name: string;
  price: number;
  defaultFee?: number;
}

export interface ReplenishmentEngineSettings {
  tenantId: string;
  defaultLookbackDays: number;
  defaultCoverageDays: number;
  defaultLeadTimeDays: number;
  defaultSafetyDays: number;
  trendWeight: number;
  trendMinimumMultiplier: number;
  trendMaximumMultiplier: number;
  stockoutAdjustmentCap: number;
  minimumValidHistoryDays: number;
  seasonalityEnabled: boolean;
  seasonalityMinimumMonths: number;
  currentPeriodWeight: number;
  historicalPeriodWeight: number;
  observedLeadTimeDeliveryCount: number;
  minimumLeadTimeObservations: number;
  leadTimeMethod: 'MANUAL' | 'OBSERVED_MEDIAN' | 'HIGHER_OF_MANUAL_AND_OBSERVED' | 'TENANT_DEFAULT';
  confidenceHighThreshold: number;
  confidenceModerateThreshold: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ForecastCalculationInput {
  tenantId: string;
  branchId: string;
  productId?: string;
  productIds?: string[];
  analysisStartDate: string;
  analysisEndDate: string;
  forecastCoverageDays: number;
  leadTimeMethod?: string;
  manualLeadTimeOverrideDays?: number | null;
  safetyPolicy?: string;
  safetyDaysOverride?: number | null;
  includeExceptionalConsumption: boolean;
  temporaryDemandMultiplier?: number | null;
  useSeasonality: boolean;
}

export interface ForecastCalculationOutput {
  tenantId: string;
  branchId: string;
  productId: string;
  analysisPeriod: {
    startDate: string;
    endDate: string;
    totalDays: number;
    validStockedDays: number;
  };
  actualConsumption: number;
  adjustedConsumption: number;
  adc: number;
  earlierHalfAdc: number;
  recentHalfAdc: number;
  trendMultiplier: number;
  seasonalityStatus: string;
  projectedDailyConsumption: number;
  projectedConsumption: number;
  effectiveLeadTimeDays: number;
  leadTimeSource: string;
  leadTimeStock: number;
  effectiveSafetyDays: number;
  safetyBuffer: number;
  targetStockLevel: number;
  expiryAdjustedUsableStock: number;
  confirmedIncoming: number;
  grossNetRequirement: number;
  confidenceScore: number;
  confidenceLabel: string;
  calculationAllowed: boolean;
  manualReviewReasons: string[];
  warnings: string[];
}

export interface BranchReplenishmentSnapshot {
  id?: string;
  tenantId: string;
  branchId: string;
  productId: string;
  calculatedAt: string;
  dataVersion: number;
  projectedDailyConsumption: number;
  projectedConsumption: number;
  leadTimeStock: number;
  safetyBuffer: number;
  protectedRequirement: number;
  expiryAdjustedUsableStock: number;
  confirmedOutboundCommitments: number;
  transferableExcess: number;
  confidenceScore: number;
  staleAfter: string;
}

export interface InventoryTransferReservation {
  id?: string;
  tenantId: string;
  sourceBranchId: string;
  destinationBranchId: string;
  productId: string;
  batchId: string | null;
  autoGenerateRunId: string;
  requestedQuantityBaseUnits: number;
  reservedQuantityBaseUnits: number;
  status: 'PENDING' | 'ACTIVE' | 'CONVERTED' | 'RELEASED' | 'EXPIRED' | 'CANCELLED';
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  convertedTransferRequestId: string | null;
}

export interface AutoGenerateOrderRun {
  id?: string;
  tenantId: string;
  runId: string;
  branchId: string;
  status: 'CALCULATING' | 'READY' | 'DRAFT' | 'SUBMITTING' | 'SUBMITTED' | 'PARTIALLY_SUBMITTED' | 'FAILED' | 'CANCELLED' | 'EXPIRED';
  configuration: {
    analysisStartDate: string;
    analysisEndDate: string;
    forecastCoverageDays: number;
    requiredDeliveryDate: string;
    safetyPolicy: string;
    leadTimeMethod: string;
    checkCentralStore: boolean;
    checkOtherBranches: boolean;
    includeExceptionalConsumption: boolean;
    applySeasonality: boolean;
    budgetCeiling?: number | null;
    temporaryDemandMultiplier?: number | null;
    productScopes?: string[];
    demandScope?: 'branch' | 'all_branches';
  };
  calculationVersion: number;
  productCountAnalysed: number;
  externalLineCount: number;
  internalLineCount: number;
  manualReviewCount: number;
  generatedBy: string;
  generatedAt: string;
  updatedAt: string;
  submissionIdempotencyKey: string | null;
  submittedAt: string | null;
  submittedOrderIds?: string[];
  submittedTransferIds?: string[];
}

export interface AutoGenerateOrderLine {
  id?: string;
  tenantId: string;
  runId: string;
  productId: string;
  masterItemId?: string;
  productName: string;
  sku: string;
  genericName: string;
  dosageForm?: string;
  baseUnit: string;
  purchasePack: string;
  unitsPerPack: number;
  venClass?: string;
  movementClass?: string;
  
  // Original outputs
  originalRecommendationBaseUnits: number;
  originalPurchasePacks: number;
  originalInternalAllocation: number;
  originalCentralAllocation: number;
  originalDonorAllocations: { branchId: string; qtyBaseUnits: number }[];

  // Final outputs
  finalRecommendationBaseUnits: number;
  finalPurchasePacks: number;
  finalInternalAllocation: number;
  finalCentralAllocation: number;
  finalDonorAllocations: { branchId: string; qtyBaseUnits: number }[];

  calculationInputs: any;
  calculationOutputs: any;
  confidenceScore: number;
  warnings: string[];
  explanation: string;

  wasOverridden: boolean;
  overrideReason: string | null;
  overriddenBy: string | null;
  overriddenAt: string | null;
  isManualAdd?: boolean;
  isOperational?: boolean;
  inventoryClass?: 'SELLABLE' | 'OPERATIONAL';
}

