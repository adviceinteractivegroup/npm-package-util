'use strict';
const { expect} = require('chai');

const {
    getHours
} = require('../lib/hours');
const {
    basicHours,
    sameOpenAndCloseTime,
    allDayHours,
    basicHoursWrongTimeFormat,
    incompleteRangeObject,
    basicHoursCloseDayLower,
    multipleHours,
    multipleHoursOverlapedWednesday,
    invalidOpenDayLabelHours,
    invalidCloseDayLabelHours,
    invalidFormat,
    reponseMultipleNotSplited,
    emptyHours,
    midnightCloseHours,
    multipleHoursMidnightClose
} = require('../test/data_mock/hours');

describe('hours', () => {
    describe('hours format', () => {
        it('No directory, should fail', () => {
            expect(() => getHours(basicHours)).to.throw('directory is required');
        });
        it('[], should return empty string', () => {
            expect(getHours([], 'google')).to.be.equal('');
        });
        it('"", should return empty string', () => {
            expect(getHours('', 'google')).to.be.equal('');
        });
        it('" ", should return empty string', () => {
            expect(getHours(' ', 'google')).to.be.equal('');
        });
        it('"   ", should return empty string', () => {
            expect(getHours('   ', 'google')).to.be.equal('');
        });
        it('{}, should return empty string', () => {
            expect(getHours({}, 'google')).to.be.equal('');
        });
        it('null, should return empty string', () => {
            expect(getHours(null, 'google')).to.be.equal('');
        });
        it('undefined, should return empty string', () => {
            expect(getHours(undefined, 'google')).to.be.equal('');
        });
        it('empty hours array, should return empty string', () => {
            expect(getHours(emptyHours, 'google')).to.be.eq('');
        });
        it('without periods, should fail by format', () => {
            expect(() => getHours(invalidFormat, 'google')).to.throw('Hours format Invalid');
        });
        it('wrong time format, should fail with two errors (28:00, 19:99)', () => {
            expect(() => getHours(basicHoursWrongTimeFormat, 'google')).to.throw('The closeTime "28:00" has invalid format, it must be (HH:MM); The closeTime "19:99" has invalid format, it must be (HH:MM); ');
        });
        it('invlid object format, should fail', () => {
            expect(() => getHours(incompleteRangeObject, 'google')).to.throw('"openTime" property is missing; "openDay" property is missing; The openDay "undefined" and closeDay "MONDAY" must be equal; The openDay "WEDNESDAY" and closeDay "MONDAY" must be equal; ');
        });
    });
    describe('getGoogleHours', () => {
        it('Basic hours, should return the same object', () => {
            expect(getHours(basicHours, 'google')).to.be.equal(basicHours);
        });
        it('Basic hours, same open and close time, should fail', () => {
            expect(() => getHours(sameOpenAndCloseTime, 'google')).to.throw('The openTime "08:00" and closeTime "08:00" must be different; ');
        });
        it('Basic hours, same open and close time "00:00", should return the same', () => {
            expect(getHours(allDayHours, 'google')).to.be.equal(allDayHours);
        });
        it('Multiple hours, should return the same object', () => {
            expect(getHours(multipleHours, 'google')).to.be.equal(multipleHours);
        });
        it('Multiple overlaped hours, should fail', () => {
            expect(() => getHours(multipleHoursOverlapedWednesday, 'google')).to.throw('WEDNESDAY: 10:00 is between (08:00 - 11:00) range');
        });
        it('Basic hours, openTime > closeTime, should fail', () => {
            expect(() => getHours(basicHoursCloseDayLower, 'google')).to.throw('THURSDAY: The openTime 19:00 must not be higher than closeTime 08:00');
        });
        it('Basic hours, wrong open day label, should fail', () => {
            expect(() => getHours(invalidOpenDayLabelHours, 'google')).to.throw('The openDay "WEDNESDAYy" is invalid; ');
        });
        it('Basic hours, wrong close day label, should fail', () => {
            expect(() => getHours(invalidCloseDayLabelHours, 'google')).to.throw('The closeDay "FTIDAY" is invalid; ');
        });
    });
    describe('getOtherTemplatesHours', () => {
        it('Basic hours, should return the same object', () => {
            expect(getHours(basicHours, 'yelp')).to.be.eql(basicHours);
        });
        it('Basic hours, same open and close time, should fail', () => {
            expect(() => getHours(sameOpenAndCloseTime, 'yelp')).to.throw('The openTime "08:00" and closeTime "08:00" must be different; ');
        });
        it('Basic hours, same open and close time "00:00", should return the same', () => {
            expect(getHours(allDayHours, 'yelp')).to.be.eql(allDayHours);
        });
        it('Multiple hours, should return one object by day', () => {
            expect(getHours(multipleHours, 'yelp')).to.be.eql(reponseMultipleNotSplited);
        });
        it('Multiple overlaped hours, should fail', () => {
            expect(() => getHours(multipleHoursOverlapedWednesday, 'yelp')).to.throw('WEDNESDAY: 10:00 is between (08:00 - 11:00) range');
        });
        it('Basic hours, openTime > closeTime, should fail', () => {
            expect(() => getHours(basicHoursCloseDayLower, 'yelp')).to.throw('THURSDAY: The openTime 19:00 must not be higher than closeTime 08:00');
        });
        it('Basic hours, wrong open day label, should fail', () => {
            expect(() => getHours(invalidOpenDayLabelHours, 'yelp')).to.throw('The openDay "WEDNESDAYy" is invalid; ');
        });
        it('Basic hours, wrong close day label, should fail', () => {
            expect(() => getHours(invalidCloseDayLabelHours, 'yelp')).to.throw('The closeDay "FTIDAY" is invalid; ');
        });
        it('empty hours array, should return empty string', () => {
            expect(getHours(emptyHours, 'yelp')).to.be.eq('');
        });
    });
    describe('hours closing at midnight (closeTime "00:00")', () => {
        it('pass-through directory, "11:00" until "00:00" is accepted and returned as is', () => {
            expect(getHours(midnightCloseHours, 'hotfrog')).to.be.eql(midnightCloseHours);
        });
        it('merged directory, "11:00" until "00:00" is accepted and keeps the midnight close', () => {
            const result = getHours(midnightCloseHours, 'cylex');
            const friday = result.periods.filter((item) => item.openDay === 'FRIDAY')[0];

            expect(friday.openTime).to.be.eq('11:00');
            expect(friday.closeTime).to.be.eq('00:00');
            expect(result.periods.length).to.be.eq(7);
        });
        it('multi-range day, a range closing at midnight is valid', () => {
            expect(getHours(multipleHoursMidnightClose, 'google')).to.be.eql(multipleHoursMidnightClose);
        });
        it('multi-range day, midnight close is the latest close when merged', () => {
            const monday = getHours(multipleHoursMidnightClose, 'cylex').periods[0];

            expect(monday.openDay).to.be.eq('MONDAY');
            expect(monday.openTime).to.be.eq('08:00');
            expect(monday.closeTime).to.be.eq('00:00');
        });
        it('an inverted range is still rejected', () => {
            expect(() => getHours(basicHoursCloseDayLower, 'hotfrog')).to.throw('THURSDAY: The openTime 19:00 must not be higher than closeTime 08:00');
        });
        it('an inverted range is still rejected next to a midnight close', () => {
            const inverted = {
                periods: [{
                    openDay: 'MONDAY',
                    openTime: '19:00',
                    closeDay: 'MONDAY',
                    closeTime: '08:00'
                }, {
                    openDay: 'TUESDAY',
                    openTime: '11:00',
                    closeDay: 'TUESDAY',
                    closeTime: '00:00'
                }]
            };

            expect(() => getHours(inverted, 'hotfrog')).to.throw('MONDAY: The openTime 19:00 must not be higher than closeTime 08:00');
        });
    });
});
