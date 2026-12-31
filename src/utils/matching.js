/**
 * Calculates a deterministic compatibility score between two listings
 * using token overlap on offers, needs, and category matching.
 * @param {Object} userListing - The active user's listing context
 * @param {Object} peerListing - The listing being compared against
 * @returns {Object} { score: number, reason: string }
 */
export function calculateMatchScore(userListing, peerListing) {
  if (!userListing || !peerListing) {
    return { score: 0, reason: "Incomplete listing data" };
  }

  // If the listing belongs to the same user, no match
  if (userListing.id === peerListing.id || (userListing.ownerId && userListing.ownerId === peerListing.ownerId)) {
    return { score: 0, reason: "Same listing or user" };
  }

  const offerUser = (userListing.offer || '').toLowerCase().trim();
  const needUser = (userListing.lookingFor || '').toLowerCase().trim();
  const catUser = (userListing.category || '').toLowerCase().trim();

  const offerPeer = (peerListing.offer || '').toLowerCase().trim();
  const needPeer = (peerListing.lookingFor || '').toLowerCase().trim();
  const catPeer = (peerListing.category || '').toLowerCase().trim();

  const stopWords = new Set(['and', 'the', 'for', 'with', 'from', 'that', 'this', 'good', 'like', 'new', 'free', 'nothing', 'help', 'any']);

  const getTokens = (str) => {
    return str
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w))
      .map(w => w.toLowerCase());
  };

  const tokensOfferUser = getTokens(offerUser);
  const tokensNeedUser = getTokens(needUser);
  const tokensOfferPeer = getTokens(offerPeer);
  const tokensNeedPeer = getTokens(needPeer);

  const getSimilarity = (tokens1, tokens2) => {
    if (tokens1.length === 0 || tokens2.length === 0) return 0;

    let matches = 0;
    tokens1.forEach(t1 => {
      if (tokens2.some(t2 => t2.includes(t1) || t1.includes(t2))) {
        matches++;
      }
    });

    return matches / Math.max(tokens1.length, tokens2.length);
  };

  const peerSatisfiesUser = getSimilarity(tokensOfferPeer, tokensNeedUser);
  const userSatisfiesPeer = getSimilarity(tokensOfferUser, tokensNeedPeer);
  const categoryMatch = Boolean(catUser && catPeer && catUser === catPeer);

  let score = 0;
  let reason = '';

  if (peerSatisfiesUser > 0.1 && userSatisfiesPeer > 0.1) {
    score = Math.min(98, Math.round(88 + Math.min(peerSatisfiesUser, userSatisfiesPeer) * 10));
    reason = `Mutual match: ${peerListing.studentName} offers "${peerListing.offer}", which aligns with your need for "${userListing.lookingFor}", and is looking for "${peerListing.lookingFor}", matching your offer of "${userListing.offer}".`;
  } else if (peerSatisfiesUser > 0.1) {
    score = Math.min(85, Math.round(70 + peerSatisfiesUser * 15) + (categoryMatch ? 3 : 0));
    reason = `Strong match: ${peerListing.studentName} offers "${peerListing.offer}", matching your need for "${userListing.lookingFor}". They are looking for "${peerListing.lookingFor}".`;
  } else if (userSatisfiesPeer > 0.1) {
    score = Math.min(78, Math.round(65 + userSatisfiesPeer * 15) + (categoryMatch ? 3 : 0));
    reason = `${peerListing.studentName} is looking for "${peerListing.lookingFor}", which aligns with your offer of "${userListing.offer}". They offer "${peerListing.offer}".`;
  } else if (categoryMatch) {
    score = 45;
    reason = `Category match: Both listings are in "${peerListing.category}".`;
  } else {
    score = 20;
    reason = `General campus listing from ${peerListing.studentName}.`;
  }

  return { score, reason };
}

/**
 * Returns the top 3 matching listings for a given listing.
 * @param {Object} currentListing - The listing to match against
 * @param {Array} allListings - List of all active listings
 * @returns {Array} Top matched listings with `{ score, reason }`
 */
export function getTopMatches(currentListing, allListings) {
  if (!currentListing || !Array.isArray(allListings)) return [];
  return allListings
    .filter(l => l.id !== currentListing.id && l.ownerId !== currentListing.ownerId)
    .map(l => ({
      ...l,
      match: calculateMatchScore(currentListing, l)
    }))
    .filter(l => l.match.score > 0)
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 3);
}
