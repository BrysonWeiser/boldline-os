---
name: google-ads-policy-flags
topic: Google Ads
task: a campaign build fails with "A policy was violated" / POLICY_ERROR / policyViolationError, health or medical keywords (chiropractor, TMJ, adjustment), exemption requests
keywords: [policy was violated, PolicyViolationDetails, POLICY_ERROR, policyViolationError, policyFindingError, exemptPolicyViolationKeys, ignorablePolicyTopics, healthcare and medicines, chiropractic adjustment, health ads, springbok campaign]
status: FIXED and live 2026-11-30
summary: Google flags health words (e.g. "chiropractic adjustment") under its Healthcare and medicines policy, and the atomic campaign mutate threw away the whole build on the first flag. createCampaign now retries up to twice via policyRetryPlan - exemptible keyword flags are resent with exemptPolicyViolationKeys (the API version of "request an exception"; they run after Google's review), exemptible ad findings with policyValidationParameter.ignorablePolicyTopics, a keyword Google says can never run is dropped (never an ad group's last one), anything else fails exactly as before. The OS build messages say which words went to review or were left out (gPolicyNote). Guard tests/verify-campaign-policy.mjs (10 checks, mutation caught).
verified: 2026-11-30
---
Found when Bryson built Springbok Wellness's campaign (screenshot: `createCampaign: A policy was violated ... trigger:
chiropractic adjustment (+2 more errors)` at mutate_operations[74]). Google's REST error: errors[].errorCode
.policyViolationError, location.fieldPathElements[0] = {fieldName:"mutate_operations", index}, details
.policyViolationDetails {key:{policyName, violatingText}, isExemptible}. Exemptions go on AdGroupCriterionOperation
.exemptPolicyViolationKeys. Helper gPolicyNote in index.html is called with a typeof guard because several UI tests lift
components out of the file without it. Also noticed on his screen: the MANUAL ad copy boxes (outline button) were
prefilled with weak template text ("Get Your Free Quote Today", "Springbok Chiropractic, LLC", Tempe / Apache Junction);
told him to use the gold "Build these N ad groups" button and check the campaign locations are Gilbert, Mesa, Chandler.
