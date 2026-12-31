export const DEFAULT_COST_PER_SQFT = 180;
export const DEFAULT_FEATURE_COSTS = {
  Balcony: 8500,
  Garden: 6000,
  Parking: 12000,
  Terrace: 10000,
  Staircase: 7500,
  'Swimming Pool': 35000
};

export function getBuiltUpArea(designConfig = {}, floorPlan = null) {
  return Number(
    designConfig?.validation?.builtUpArea ||
    floorPlan?.plot?.builtUpArea ||
    designConfig?.floorPlan?.plot?.builtUpArea ||
    ((designConfig?.plotSize?.area || 0) * (designConfig?.floors || 1)) ||
    designConfig?.rooms?.reduce((s, r) => s + Number(r.area || (r.width || 0) * (r.depth || 0)), 0) ||
    0
  );
}

export function estimateDesignCost(designConfig = {}, floorPlan = null) {
  const costInputs = designConfig.costInputs || {};
  const costPerSqft = Number(costInputs.costPerSqft || costInputs.baseRatePerSqFt || DEFAULT_COST_PER_SQFT);
  const featureCosts = { ...DEFAULT_FEATURE_COSTS, ...(costInputs.featureCosts || {}) };
  const features = Array.isArray(designConfig.features) ? designConfig.features : [];
  const selectedFeatures = features.map(name => ({ name, cost: Number(featureCosts[name] || 0) }));
  const selectedFeatureCosts = selectedFeatures.reduce((s, f) => s + f.cost, 0);
  const builtUpArea = getBuiltUpArea(designConfig, floorPlan);
  const baseConstructionCost = Math.round(builtUpArea * costPerSqft);
  const estimatedCost = Math.round(baseConstructionCost + selectedFeatureCosts);
  return {
    builtUpArea,
    costPerSqft,
    selectedFeatures,
    selectedFeatureCosts,
    baseConstructionCost,
    estimatedCost,
    formula: 'estimated_cost = built_up_area × cost_per_sqft + selected_feature_costs'
  };
}
