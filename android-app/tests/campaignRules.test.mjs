import test from 'node:test';
import assert from 'node:assert/strict';
import { isCampaignItemEligible } from '../campaignRules.ts';

test('campaign accepts the exact eligible dish',()=>{
  assert.equal(isCampaignItemEligible('Kulhad Tea','Kulhad Tea','Tea & Coffee'),true);
});
test('campaign accepts a matching eligible category',()=>{
  assert.equal(isCampaignItemEligible('Tea & Coffee','Lemon Tea','Tea & Coffee'),true);
});
test('campaign rejects a dish outside the eligible category',()=>{
  assert.equal(isCampaignItemEligible('Tea & Coffee','Cold Coffee','Cold Drinks & Shakes'),false);
});
test('campaign without an item/category restriction accepts any available menu item',()=>{
  assert.equal(isCampaignItemEligible(null,'Veg Burger','Burgers'),true);
});
