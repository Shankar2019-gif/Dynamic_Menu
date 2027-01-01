/**
 * Domain sample datasets and action metadata for UPVC ERP modules.
 */

export const ACTION_META = [
  { code: 'view', label: 'View', tone: 'bg-slate-100 text-slate-800 border-slate-300' },
  { code: 'create', label: 'Create', tone: 'bg-indigo-50 text-[#312E81] border-indigo-200' },
  { code: 'edit', label: 'Edit', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  { code: 'delete', label: 'Delete', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  { code: 'approve', label: 'Approve', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { code: 'reject', label: 'Reject', tone: 'bg-orange-50 text-orange-700 border-orange-200' },
  { code: 'export', label: 'Export', tone: 'bg-teal-50 text-teal-700 border-teal-200' },
  { code: 'print', label: 'Print', tone: 'bg-violet-50 text-violet-700 border-violet-200' },
  { code: 'assign', label: 'Assign', tone: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  { code: 'dispatch', label: 'Dispatch', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  { code: 'complete', label: 'Complete', tone: 'bg-lime-50 text-lime-800 border-lime-200' },
  { code: 'inspect', label: 'Inspect', tone: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200' },
];

export const ACTION_META_BY_CODE = Object.fromEntries(
  ACTION_META.map((item) => [item.code, item])
);

const MODULE_DATASETS = {
  masters: {
    summary: 'Central UPVC master definitions: multi-chamber profiles, glass types, hardware fittings, and CNC machinery.',
    columns: ['Code', 'Specification', 'Category', 'Status'],
    rows: [
      { id: 'PRF-60C', col1: 'PRF-60C', col2: '60mm Casement Outer Frame (3-Chamber White)', col3: 'UPVC Profile', status: 'Active' },
      { id: 'GLS-24D', col1: 'GLS-24D', col2: '24mm Double Glazed Toughened Unit (DGU)', col3: 'Glass Spec', status: 'Active' },
      { id: 'HDW-MPL', col1: 'HDW-MPL', col2: 'SS304 Multi-Point Espagnolette Lock 1200mm', col3: 'Hardware', status: 'Active' },
      { id: 'MCH-WLD4', col1: 'MCH-WLD4', col2: '4-Head CNC Corner Welding Machine Line-A', col3: 'Machine', status: 'Calibrated' },
    ],
  },
  customers: {
    summary: 'Builders, architects, dealers, and retail site enquiries with scheduled follow-ups.',
    columns: ['Client ID', 'Customer / Project', 'Contact & Site', 'Stage'],
    rows: [
      { id: 'CUS-1042', col1: 'CUS-1042', col2: 'Skyline Residency Towers (140 Windows)', col3: 'Noida Sector 62', status: 'Follow-Up' },
      { id: 'CUS-1043', col1: 'CUS-1043', col2: 'Arora Villa Renovation (Sliding Doors)', col3: 'Gurugram DLF Phase IV', status: 'Site Measured' },
      { id: 'CUS-1044', col1: 'CUS-1044', col2: 'Apex Commercial Complex', col3: 'Faridabad NIT', status: 'New Enquiry' },
    ],
  },
  quotations: {
    summary: 'Itemized UPVC frame estimations with profile weight, glazing area, hardware BOM, and commercial approvals.',
    columns: ['Quote #', 'Project & Scope', 'Estimated Value', 'Approval Status'],
    rows: [
      { id: 'QT-2026-081', col1: 'QT-2026-081', col2: 'Skyline Towers — 3-Track Sliding UPVC', col3: '₹ 8,45,000', status: 'Pending Approval' },
      { id: 'QT-2026-082', col1: 'QT-2026-082', col2: 'Arora Villa — Acoustic DGU Casement', col3: '₹ 3,12,500', status: 'Approved' },
      { id: 'QT-2026-083', col1: 'QT-2026-083', col2: 'Greenfield School — Fixed Louvers', col3: '₹ 5,70,000', status: 'Draft' },
    ],
  },
  orders: {
    summary: 'Confirmed manufacturing orders progressing from engineering release to finished goods dispatch.',
    columns: ['Order #', 'Customer', 'Frames Qty', 'Progress'],
    rows: [
      { id: 'ORD-5109', col1: 'ORD-5109', col2: 'Arora Villa Renovation', col3: '28 Units', status: 'In Fabrication' },
      { id: 'ORD-5110', col1: 'ORD-5110', col2: 'Horizon Heights Block B', col3: '96 Units', status: 'Cutting Released' },
      { id: 'ORD-5111', col1: 'ORD-5111', col2: 'Metro Clinic Interiors', col3: '14 Units', status: 'Ready for Dispatch' },
    ],
  },
  production: {
    summary: 'Shop-floor execution across optimization cutting lists, GI reinforcement, 4-head welding, and hardware assembly.',
    columns: ['Batch #', 'Order & Line Item', 'Workstation', 'Stage Status'],
    rows: [
      { id: 'PRD-881', col1: 'PRD-881', col2: 'ORD-5109 — 1500x1200 Sliding Sash', col3: 'CNC Double-Mitre Saw', status: 'In Progress' },
      { id: 'PRD-882', col1: 'PRD-882', col2: 'ORD-5110 — Casement Outer Frame', col3: '4-Head Welder #2', status: 'Welding Queued' },
      { id: 'PRD-883', col1: 'PRD-883', col2: 'ORD-5111 — Fixed Partition Mullions', col3: 'Assembly Bay 3', status: 'Completed' },
    ],
  },
  inventory: {
    summary: 'Warehouse stock levels for 5.8m UPVC profile bars, float/toughened glass crates, and hardware kits.',
    columns: ['SKU', 'Material Description', 'Available Qty', 'Stock State'],
    rows: [
      { id: 'INV-UPV-01', col1: 'INV-UPV-01', col2: '60mm Casement Frame White (5.8m Bar)', col3: '340 Bars', status: 'Healthy' },
      { id: 'INV-GLS-08', col1: 'INV-GLS-08', col2: '8mm Clear Toughened Glass Sheet', col3: '1,420 Sq.ft', status: 'Healthy' },
      { id: 'INV-HDW-19', col1: 'INV-HDW-19', col2: 'Friction Stay Hinges 16-inch SS304', col3: '42 Pairs', status: 'Reorder Soon' },
    ],
  },
  quality: {
    summary: 'Pre-dispatch inspection checklists for corner weld strength, EPDM gasket seating, and water drainage slots.',
    columns: ['QC Lot', 'Batch Reference', 'Checklist Score', 'QC Verdict'],
    rows: [
      { id: 'QC-309', col1: 'QC-309', col2: 'PRD-883 (Metro Clinic 14 Units)', col3: '100% Pass', status: 'Cleared' },
      { id: 'QC-310', col1: 'QC-310', col2: 'PRD-881 (Arora Villa Batch 1)', col3: 'Pending Check', status: 'Awaiting Inspect' },
    ],
  },
  dispatch: {
    summary: 'Vehicle loading schedules, site delivery challans, and field installation sign-offs.',
    columns: ['Dispatch ID', 'Order & Site', 'Schedule Date', 'Delivery Status'],
    rows: [
      { id: 'DSP-441', col1: 'DSP-441', col2: 'ORD-5111 — Metro Clinic Site', col3: '2026-12-30', status: 'Scheduled' },
      { id: 'DSP-442', col1: 'DSP-442', col2: 'ORD-5104 — Lotus Residency', col3: '2026-12-29', status: 'Installed' },
    ],
  },
  finance: {
    summary: 'Customer advances, vendor settlements, GST invoicing, and factory operational expense vouchers.',
    columns: ['Voucher / Inv #', 'Party / Ledger', 'Amount', 'Payment Status'],
    rows: [
      { id: 'INV-9021', col1: 'INV-9021', col2: 'Arora Villa Renovation (50% Advance)', col3: '₹ 1,56,250', status: 'Received' },
      { id: 'BILL-312', col1: 'BILL-312', col2: 'Saint-Gobain Glass Distributors', col3: '₹ 2,18,000', status: 'Pending Approval' },
    ],
  },
  reports: {
    summary: 'Exportable operational summaries across revenue, scrap wastage, inventory turnover, and receivables.',
    columns: ['Report ID', 'Report Title', 'Period', 'Format'],
    rows: [
      { id: 'RPT-SLS-12', col1: 'RPT-SLS-12', col2: 'Monthly UPVC Order & Conversion Summary', col3: 'Dec 2026', status: 'Ready' },
      { id: 'RPT-PRD-12', col1: 'RPT-PRD-12', col2: 'Profile Off-Cut & Scrap Optimization', col3: 'Dec 2026', status: 'Ready' },
    ],
  },
};

export function getDatasetForMenuKey(menuKey = '') {
  const prefix = String(menuKey).split('.')[0];
  return (
    MODULE_DATASETS[prefix] || {
      summary:
        'Dynamic RBAC-protected workspace module. All buttons and operations respect your granted DynamoDB permissions.',
      columns: ['Record ID', 'Item Title', 'Module Key', 'Status'],
      rows: [
        {
          id: 'REC-001',
          col1: 'REC-001',
          col2: `Sample Entry for ${menuKey || 'Module'}`,
          col3: menuKey || 'custom',
          status: 'Active',
        },
        {
          id: 'REC-002',
          col1: 'REC-002',
          col2: `Workflow Item for ${menuKey || 'Module'}`,
          col3: menuKey || 'custom',
          status: 'Pending',
        },
      ],
    }
  );
}
