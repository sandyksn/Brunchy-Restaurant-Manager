export function isCampaignItemEligible(eligibleValue:string|null|undefined,itemName:string,itemCategory:string):boolean {
  const eligible=String(eligibleValue||'').trim().toLowerCase();
  if(!eligible) return true;
  return eligible===itemName.trim().toLowerCase()||eligible===itemCategory.trim().toLowerCase();
}
