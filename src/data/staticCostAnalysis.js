/* Static data — same shape as Widget.get_cost_analysis / Widget.get_work_packages (docs/FUNCTIONS_2Point0concepts.md).
   Values reproduce the client sample screen (AV_Bayut_KSA_SoundPod, V1, SAR).
   Switching to live data = replacing these two objects with the Custom API responses. */

// result of Custom API Widget_Get_Cost_analysis (one call, first paint)
export const BUNDLE = {
  status: 'success',
  context: {
    user: { name: 'Sara Haddad', email: 'sara@2point0.test' },
    entity: 'SAUDI',
    entityName: 'SAUDI ARABIA',
    currency: 'SAR',
    isDealOwner: false,
    countryId: 'CTY_KSA', currencyId: 'CUR_SAR',
    estimateCountryId: 'CTY_KSA',   // Estimate.Country (header dropdown); countries = Country records with Index 1 (UAE) / 2 (KSA)
    countries: [{ id: 'CTY_UAE', name: 'United Arab Emirates', code: 'UAE', currency: 'AED' }, { id: 'CTY_KSA', name: 'Saudi Arabia', code: 'SAR', currency: 'SAR' }],
    tax: { rate: 15, name: 'VAT 15%' },
    divisionId: 'DIV_AV',   // Estimate.Division (first from the CRM deal); divisions = Reporting_Tags Division options
    divisions: [{ id: 'DIV_AV', name: 'Audio Visual', code: 'AV' }, { id: 'DIV_DS', name: 'Digital Signage', code: 'DS' }, { id: 'DIV_SH', name: 'Shared/Overhead', code: 'SH' }],
    fx: { base: 'SAR', asOf: '', stale: false, missing: [] }   // asOf '' = fixed official pegs
  },
  deal: {
    id: 'QT-26091',
    crmDealId: '5725767000001234567',
    title: 'AV_Bayut_KSA_SoundPod',
    owner: 'Prashant Walvatkar',
    accountName: 'Bayut Saudi Arabia',
    site: 'Riyadh Office',
    stage: 'Quote Request'
  },
  costing: {
    id: 'COST_BAYUT',
    name: 'Sound Pod Supply & Installation',
    currentVersionId: 'COST_BAYUT_V1',
    quoteStatuses: ['Draft', 'Submit for Review', 'Accepted', 'Declined', 'Expired', 'Closed'],   // sample only — live: Status records with Module "Quotation"
    // Category form records (Widget.get_cost_analysis → costing.categories), in Creator order
    categories: [
      { id: 'C0', name: '2point0 Services' }, { id: 'C1', name: 'Hardware' }, { id: 'C2', name: 'Software' },
      { id: 'C3', name: 'Outsourced Services' }, { id: 'C4', name: 'Logistics' }, { id: 'C5', name: 'Internal Services' }
    ],
    versions: [
      {
        id: 'COST_BAYUT_V1',
        version: 1,
        name: 'Initial Costing',
        label: 'QT-26091 - V1',          // Versions lookup display value: Quote_No + " - " + Version
        history: '[16-Sep-2026 14:01:00] V.1 · Updated · Sara Haddad\n• Quantity · Framery Connect workspace licence: 2 → 3\n• Total price: SAR 36,000.00 → SAR 61,560.00\n\n[13-Sep-2026 15:08:00] V.1 · Created · Prashant Walvatkar\n• Initial costing with 2 lines',
        isCurrent: true,
        createdAt: '2026-09-13T15:08:00.000Z',
        // Server-side aggregation of the version's lines by Category (cost = Σ qty × unit cost, price = Σ qty × unit price)
        categoryTotals: [
          { category: 'Hardware', cost: 2520, price: 7560 },
          { category: 'Software', cost: 18000, price: 54000 }
        ]
      }
    ],
    readiness: { boq: false, milestones: true, scope: true },
    boqIssues: [
      { lineId: 'COST_BAYUT_L2', label: 'Framery Connect workspace licence', missing: ['Brand', 'Model'] }
    ],
    // Payment_Milestone grid: MILESTONES → name, Percentage, AMOUNT → amount (0 = widget computes % × total), Terms
    paymentTerms: [
      { id: 'PT1', milestone: 1, name: 'Advance', percentage: 70, amount: 0, terms: 'Advance along with the PO' },
      { id: 'PT2', milestone: 2, name: 'Delivery', percentage: 20, amount: 0, terms: 'Delivery of hardware' },
      { id: 'PT3', milestone: 3, name: 'Handover', percentage: 10, amount: 0, terms: 'Completion of installation, testing and commissioning' }
    ],
    // Estimate rich-text fields (HTML). Empty ones may be sent as '' and are hidden.
    scopeOfWork: '<p>Supply, installation, configuration, testing, commissioning, and handover for Sound Pod Supply &amp; Installation.</p>',
    scopes: [
      { key: 'av', title: 'Audio Visual Scope', html: '<p>Supply, installation, configuration, testing, commissioning, and handover for Sound Pod Supply &amp; Installation.</p><ul><li>3 × Framery One Compact pods</li><li>Site survey and final positioning</li></ul>' },
      { key: 'software', title: 'Software License Scope', html: '<p>Framery Connect workspace licence, 1 year, per pod.</p>' },
      { key: 'signature', title: 'Digital Signature Scope', html: '' },
      { key: 'maintenance', title: 'Maintenance Contract Scope', html: '<p>Framery Care preventive maintenance, 2 visits per year for 12 months.</p>' },
      { key: 'terms', title: 'Terms and Conditions', html: '<p>The final scope remains subject to approved drawings, site readiness, and the issued quotation.</p>' }
    ],
    amcSelections: [
      { id: 'AMC1', title: 'Framery Care — preventive maintenance', provider: 'Framery Middle East', coverage: '2 visits / year', annualValue: 4800, durationMonths: 12 }
    ],
    softwareSelections: [
      { id: 'SW1', product: 'Framery Connect', vendor: 'Framery', licenseModel: 'Per pod, annual', annualCost: 6000, durationMonths: 12 }
    ],
    quotes: [
      {
        id: 'Q1', quoteNumber: 'QT-26091-V1', version: 1, versionId: 'COST_BAYUT_V1', status: 'Accepted',
        createdAt: '2026-09-13T15:08:00.000Z', statusUpdatedAt: '2026-09-16T14:01:00.000Z', total: 187305,
        sentAt: '', fileUrl: '', projectId: '4100000000001001'
      }
    ]
  }
};

// result of Custom API Widget_Get_Work_packages (lazy: Work Packages tab or BOQ panel, once per version)
export const WORK_PACKAGES = {
  status: 'success',
  versionId: 'COST_BAYUT_V1',
  currency: 'SAR',
  fxMissing: [],
  tax: { rate: 15, name: 'VAT 15%' },   // Taxes record for the estimate's country (Widget.get_work_packages → tax)
  workPackages: [
    { id: 'COST_BAYUT_WP_1', code: 'WP01', name: 'Sound Pods' },
    { id: 'COST_BAYUT_WP_2', code: 'WP02', name: 'Pod Software' }
  ],
  lines: [
    {
      id: 'COST_BAYUT_L1', workPackageId: 'COST_BAYUT_WP_1', category: 'Hardware', type: 'Acoustic Pod',
      vendor: 'Framery Middle East', brand: 'Framery', model: 'One Compact', sku: 'FR-ONE-C',
      description: 'Smart soundproof office pod, single person', uom: 'unit', warranty: 2, productId: 'P1', specSheet: '1702283749123_Framery One Compact - Spec Sheet.pdf', certifications: '1702283749124_Framery One Compact - CE Certificate.pdf',
      ids: { category: 'C1', type: 'T1', brand: 'B1', sku: 'P1', vendor: 'V1', uom: 'U1', currency: 'CUR_SAR' },
      extendedWarranty: 0, quantity: 3, unitCost: 840, markup: 200, unitPrice: 2520
    },
    {
      id: 'COST_BAYUT_L2', workPackageId: 'COST_BAYUT_WP_2', category: 'Software', type: 'Licence',
      vendor: 'Framery', brand: '', model: '', sku: 'FR-CONNECT-1Y',
      description: 'Framery Connect workspace licence', uom: 'licence', warranty: 0, productId: 'P5',
      ids: { category: 'C2', type: 'T4', brand: 'B1', sku: 'P5', vendor: 'V2', uom: 'U2', currency: 'CUR_SAR' },
      extendedWarranty: 0, quantity: 3, unitCost: 6000, markup: 200, unitPrice: 18000
    }
  ]
};

// Static mode only: the CRM Deals "Stage" picklist as declared in the app's deal_crm datasource.
// Live mode reads it from CRM through Widget.deal_stage (action "list").
export const DEAL_STAGES = ['Qualification', 'Needs Analysis', 'Value Proposition', 'Id. Decision Makers', 'Proposal/Price Quote',
  'Negotiation/Review', 'Closed Won', 'Closed Lost', 'Closed Lost to Competition'];

// Static mode only: sample Product records in the shape of the SKU Custom API response (items[]).
export const PRODUCTS = [
  { id: 'P1', sku: 'FR-ONE-C', itemName: 'Framery One Compact', category: 'Hardware', type: 'Acoustic Pod', brand: 'Framery', model: 'One Compact', description: 'Smart soundproof office pod, single person', uom: 'unit', vendor: 'Framery Middle East', warranty: '2 Years', unitCost: 840, sellingPrice: 2520, currency: 'SAR' },
  { id: 'P2', sku: 'FR-ONE-L', itemName: 'Framery One Lounge', category: 'Hardware', type: 'Acoustic Pod', brand: 'Framery', model: 'One Lounge', description: 'Soundproof lounge pod with sofa seating', uom: 'unit', vendor: 'Framery Middle East', warranty: '2 Years', unitCost: 1150, sellingPrice: 3200, currency: 'SAR' },
  { id: 'P3', sku: 'FR-Q-4', itemName: 'Framery Q', category: 'Hardware', type: 'Meeting Pod', brand: 'Framery', model: 'Q', description: 'Meeting pod for up to 4 people', uom: 'unit', vendor: 'Framery Middle East', warranty: '2 Years', unitCost: 2900, sellingPrice: 7400, currency: 'SAR' },
  { id: 'P4', sku: 'SH-MXA910', itemName: 'Shure MXA910', category: 'Hardware', type: 'Microphone', brand: 'Shure', model: 'MXA910', description: 'Ceiling array microphone', uom: 'unit', vendor: 'AV Distribution', warranty: '2 Years', unitCost: 14500, sellingPrice: 19800, currency: 'SAR' },
  { id: 'P5', sku: 'SH-MXA920', itemName: 'Shure MXA920', category: 'Hardware', type: 'Microphone', brand: 'Shure', model: 'MXA920', description: 'Ceiling array microphone, square', uom: 'unit', vendor: 'AV Distribution', warranty: '2 Years', unitCost: 16200, sellingPrice: 22100, currency: 'SAR' },
  { id: 'P6', sku: 'FR-CONNECT-1Y', itemName: 'Framery Connect', category: 'Software', type: 'Licence', brand: 'Framery', model: 'Connect', description: 'Framery Connect workspace licence', uom: 'licence', vendor: 'Framery', warranty: '', unitCost: 6000, sellingPrice: 18000, currency: 'SAR' }
];
