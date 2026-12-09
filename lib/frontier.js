'use strict';
const asyncLoop = require('node-async-loop');
const { getAddressScore } = require('./addressScore');
const { getPhoneScore } = require('./phoneScore');
const { parseAddress } = require('./address');
const sorensen = require('./sorensen');
const { filterStopWords } = require('./businessName');
const levenshtein = require('./levenshtein');

// decode a url-encoded name without throwing on malformed input (a stray '%' throws URIError)
const decodeName = value => {
  const text = `${value}`.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(text);
  } catch (err) {
    return text;
  }
};

// list the fields calculateBusinessScores dereferences, so a skipped entry says why it was skipped.
// phone is deliberately not required: getPhoneScore() degrades a missing number to a 0 score, and
// phone-less clients are legitimate (searchAPIUrl only queries by phone when there is one).
const missingBusinessData = (client, parsedClientAddr, directory) => {
  const missing = [];
  if (!client) {
    missing.push('client');
  } else if (!client.businessName) {
    missing.push('client.businessName');
  }
  if (!parsedClientAddr) {
    missing.push('parsedClientAddr');
  }
  if (!directory) {
    missing.push('directory');
    return missing;
  }
  if (!directory.parseAddress) {
    missing.push('directory.parseAddress');
  }
  if (!directory.name) {
    missing.push('directory.name');
  }
  return missing;
};

const calculateBusinessScores = (client, parsedClientAddr, directory) => {
  // a directory entry without a name/phone must be skipped, not thrown on: one empty
  // row used to abort the whole result set with "reading 'decodeURLpart' of undefined"
  const missing = missingBusinessData(client, parsedClientAddr, directory);
  if (missing.length > 0) {
    console.log(`frontier: skipping directory entry, missing ${missing.join(', ')}`);
    return null;
  }
  const clientName = filterStopWords(decodeName(client.businessName).toLowerCase());
  const directoryName = filterStopWords(decodeName(directory.name).toLowerCase()).replace(/\s+/g, ' ').trim();
  parsedClientAddr.hide = client.hide;
  directory.addrScore = getAddressScore(parsedClientAddr, directory.parseAddress);
  directory.phoneScore = getPhoneScore(client.phone, directory.phone);
  directory.nameSorensenScore = sorensen(clientName, directoryName);
  directory.nameLevenshteinScore = levenshtein(clientName, directoryName);
  return directory;
};

const parseDirectoryBusinessesAddress = (businessesArray) => {
  return new Promise((resolve, reject) => {
    let businesses = [];
    asyncLoop(businessesArray, (result, next) => {//loop execute asynchronous each element
      parseAddress(result.address)
        .then(address => {
          result.parseAddress = address;
          businesses.push(result);// add parseAddress element into the objet
          next();
        })
        .catch(err => {
          reject(err);
        });
    }, (err) => {
      if (err) {
        reject(err);
      }
      resolve(businesses);
    });
  });
};

const getBestResult = ({ scores, query, client }) => {
  let bestScore = null;
  let results = scores.filter(business => {
    console.log(`nameSorensen: ${business.nameSorensenScore}`);
    console.log(`nameLeven: ${business.nameLevenshteinScore}`);
    console.log(`addr: ${business.addrScore}`);
    console.log(`phone: ${business.phoneScore}`);
    // Every name-based branch also requires phone or address agreement.
    // A bare name match used to be enough: `(nameSorensen >= 0.55 ||
    // nameLevenshtein < 5) ||`. For a chain — "Ampol Albany Diesel Stop"
    // against "Ampol Kunda Park Diesel Stop" — the brand tokens carry the
    // score, so a different branch of the same business was accepted and its
    // URL stored as the client's listing. `business.link` is the "we already
    // have the URL" path (caller-supplied); ~/hotfrog/lib/frontier.js had
    // already dropped the name-only branch.
    if (
      business.link ||

      // phone similar, address sorta close, name not so much
      (business.nameSorensenScore > 0.2 && business.addrScore >= 0.60 && business.phoneScore === 1) ||

      (business.nameSorensenScore >= 0.55 || business.nameLevenshteinScore < 15) && business.phoneScore === 1 ||
      (business.nameSorensenScore >= 0.52 || business.nameLevenshteinScore < 10) && business.addrScore >= 0.95 ||
      (business.nameSorensenScore >= 0.58 || business.nameLevenshteinScore < 10) && business.addrScore >= 0.85 ||
      business.nameSorensenScore >= 0.7 && business.nameLevenshteinScore < 6 &&
      (business.addrScore >= 0.85 || business.phoneScore === 1) ||
      business.phoneScore === 1 && business.addrScore > 0.95) {
      return business;
      // if (business.nameSorensenScore >= 0.65 && business.nameLevenshteinScore < 8) {
      //   return business;
    }
  });

  results.forEach(business => {
    if (client.hide) {
      business.totalScore = (business.phoneScore * 0.6 + business.addrScore + business.nameSorensenScore * 1.4) / 3;
    } else {
      business.totalScore = (business.addrScore * 1.8 + business.phoneScore + business.nameSorensenScore) / 3;
    }
  });

  if (results.length > 0) {
    bestScore = results[0];
    results.forEach(business => {
      if (business.totalScore > bestScore.totalScore) {
        bestScore = business;
      }
    });
  }
  //  else if(results.length === 0) {
  //   results = scores.filter(business => {
  //     if (business.nameSorensenScore >= 0.75) {
  //       return business;
  //     }
  //   });
  //   if(results.length > 0) {
  //     bestScore = results[0];
  //     results.forEach(business => {
  //       if(business.nameLevenshteinScore < bestScore.nameLevenshteinScore) {
  //         bestScore = business;
  //       }
  //     });
  //   }
  // }

  if (bestScore) {
    delete bestScore.query;
    delete bestScore.nameSorensenScore;
    delete bestScore.nameLevenshteinScore;
    delete bestScore.addrScore;
    delete bestScore.phoneScore;
    delete bestScore.totalScore;
    delete bestScore.parseAddress;

    return {
      message: 'OK',
      results: true,
      query,
      result: [bestScore]
    };
  } else {
    return { error: { message: 'not found' }, results: false, query };
  }
};

const frontier = data => {
  let client = data.client;
  let resultsArray = data.resultsArray;
  let query = '';
  if (data.error) {
    query = data.error.query;
  } else if (resultsArray.length > 0) {
    query = resultsArray[0].query;
  }
  return new Promise((resolve, reject) => {
    let parsedClientAddr = {};
    if (data && data.error) {
      resolve(data);
    }
    if (!resultsArray.length) {
      resolve({ error: { message: 'not found' } });
    }

    //Parse address data client
    parseAddress(`${client.street1}${client.street2}, ${client.city}, ${client.state}, ${client.postal}`)
      .then(result => {
        parsedClientAddr = result;
        return parseDirectoryBusinessesAddress(resultsArray);//Parse address to directories results
      })
      .then(parsedResults => {
        // filter out parsed results that do not match zipcode
        let filteredParsedResults = [];
        parsedResults.forEach(result => {
          if (`${client.postal}`.replace(" ", "") === `${result.parseAddress.postal_code}`.replace(" ", "")) {
            filteredParsedResults.push(result);
          } else if (!result.parseAddress || !result.parseAddress.postal_code) {
            filteredParsedResults.push(result);
          } else if (client.link) {
            filteredParsedResults.push(result);
          }
        });
        parsedResults = filteredParsedResults;

        console.log("parsed results");
        console.log(parsedResults);

        let directoryBusiness = parsedResults.map(directory => {
          return calculateBusinessScores(client, parsedClientAddr, directory);//Calculate Address Score, Phone Score and Name Score
        }).filter(Boolean);
        return Promise.resolve(directoryBusiness);
      })
      .then(directoryBusiness => {
        
        let bestResult = getBestResult({ scores: directoryBusiness, query, client });
        if (bestResult) {
          resolve(bestResult);
        } else {
          reject({});
        }
      })
      .catch(error => {
        return reject(error);
      });
  });
};

exports = module.exports = {
  frontier,
  calculateBusinessScores,
  parseDirectoryBusinessesAddress,
  getBestResult
};
