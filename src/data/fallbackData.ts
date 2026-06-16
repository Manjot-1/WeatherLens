/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WeatherRecord } from '../types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

// Helper to get Season based on month & city
function getSeason(month: number, city: string): 'Spring' | 'Summer' | 'Monsoon' | 'Winter' | 'Autumn' {
  if (city === 'Chennai') {
    // Chennai climate is hot & humid all year, Northeast Monsoon in Oct-Dec
    if (month >= 9 && month <= 11) return 'Monsoon'; // Oct-Dec
    if (month >= 0 && month <= 1) return 'Winter'; // Jan-Feb
    if (month >= 2 && month <= 5) return 'Summer'; // Mar-Jun
    return 'Spring'; // Jul-Sep
  }

  if (city === 'Mumbai') {
    if (month >= 5 && month <= 8) return 'Monsoon'; // Jun-Sep
    if (month >= 11 || month <= 1) return 'Winter'; // Dec-Feb
    if (month >= 2 && month <= 4) return 'Summer'; // Mar-May
    return 'Autumn';
  }

  // Delhi, Chandigarh, Rishikesh, Bangalore standard North/South representations
  if (month >= 11 || month <= 1) return 'Winter'; // Dec-Feb
  if (month >= 2 && month <= 4) return 'Spring'; // Mar-May
  if (month >= 5 && month <= 6) return 'Summer'; // Jun-Jul
  if (month >= 7 && month <= 8) return 'Monsoon'; // Aug-Sep
  return 'Autumn'; // Oct-Nov
}

// Pseudo-random normal distribution using Box-Muller transform
function randomNormal(mean: number, std: number): number {
  const u1 = Math.random();
  const u2 = Math.random();
  if (u1 === 0) return mean; // avoid ln(0)
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z0 * std + mean;
}

export function generateSyntheticData(city: string): WeatherRecord[] {
  const records: WeatherRecord[] = [];
  const endDate = new Date(2026, 5, 15); // Current date June 15, 2026
  const startDate = new Date(2025, 5, 16); // 365 days ago

  const daysTotal = 365;
  
  for (let i = 0; i < daysTotal; i++) {
    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + i);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth(); // 0-based
    const day = currentDate.getDate();
    const monthName = MONTH_NAMES[month];
    const dayName = DAYS_OF_WEEK[currentDate.getDay()];
    
    // Day of year (0-364)
    const dayOfYear = Math.floor((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Base temperature model using sine curve
    // Cycle peaks around June/July, troughs in January
    const seasonalFactor = Math.sin((dayOfYear - 120) * 2 * Math.PI / 365); // -1 to 1

    let tempMax = 30;
    let tempMin = 18;
    let humidityMean = 50;
    let precProbability = 0.1;
    let precAverageAmount = 1.0;
    let windSpeedMean = 12;

    switch (city) {
      case 'Delhi':
        // Summer (Mar-Jun): temp 35-46°C, humidity 20-40% 
        // Monsoon (Jul-Sep): temp 30-38°C, rain 5-50mm/day
        // Autumn (Oct-Nov): temp 20-32°C, humidity 40-60%
        // Winter (Dec-Feb): temp 5-22°C, humidity 60-80%
        tempMax = 28 + seasonalFactor * 13; // 15 to 41 hover
        tempMin = 15 + seasonalFactor * 11; // 4 to 26 hover
        humidityMean = 55 - seasonalFactor * 25; // drier in summer, wetter in winter/monsoon
        
        // Monsoon precipitation spike (July-September, days 30 to 120 approx)
        if (month >= 6 && month <= 8) { // Jul-Sep
          precProbability = 0.55;
          precAverageAmount = 15;
          tempMax -= 4; // cooling during monsoon rain
        } else if (month === 5) { // June
          precProbability = 0.2;
          precAverageAmount = 5;
        } else {
          precProbability = 0.05;
          precAverageAmount = 0.8;
        }
        windSpeedMean = 14 + (seasonalFactor > 0.3 ? 4 : 0);
        break;

      case 'Mumbai':
        // Coastal, warm and humid. Summer: 30-36, humidity 70. Monsoon: Jul-Sep heavy rain. Winter: 22-30.
        tempMax = 31 + seasonalFactor * 3; // very narrow range: 28 to 34
        tempMin = 21 + seasonalFactor * 4; // 17 to 25
        humidityMean = 75 + seasonalFactor * 10; // high humidity year round
        if (month >= 5 && month <= 8) { // Jun-Sep heavy rain
          precProbability = 0.75;
          precAverageAmount = 35; // extreme rains
          tempMax -= 2;
        } else {
          precProbability = 0.02;
          precAverageAmount = 0.1;
        }
        windSpeedMean = 15;
        break;

      case 'Bangalore':
        // Moderate pleasant climate year round. 20-32.
        tempMax = 28 + seasonalFactor * 3.5; // 24.5 to 31.5
        tempMin = 18 + seasonalFactor * 2.5; // 15.5 to 20.5
        humidityMean = 62 + seasonalFactor * 8;
        if (month >= 5 && month <= 9) { // Jun-Oct moderate rain
          precProbability = 0.40;
          precAverageAmount = 8;
        } else {
          precProbability = 0.10;
          precAverageAmount = 1.5;
        }
        windSpeedMean = 13;
        break;

      case 'Rishikesh':
        // Hill station. Pleasant summers (25-38), cold winters (4-18)
        tempMax = 25 + seasonalFactor * 11; // 14 to 36
        tempMin = 11 + seasonalFactor * 10; // 1 to 21
        humidityMean = 60 + seasonalFactor * 5;
        if (month >= 6 && month <= 8) { // Monsoon Jul-Sep
          precProbability = 0.60;
          precAverageAmount = 22;
          tempMax -= 3;
        } else {
          precProbability = 0.08;
          precAverageAmount = 1.2;
        }
        windSpeedMean = 10;
        break;

      case 'Chandigarh':
        // Similar to Delhi but closer to hills - slightly cooler, more rain in showers
        tempMax = 27 + seasonalFactor * 12.5; // 14.5 to 39.5
        tempMin = 14 + seasonalFactor * 11; // 3 to 25
        humidityMean = 58 - seasonalFactor * 20;
        if (month >= 6 && month <= 8) { // Jul-Sep
          precProbability = 0.50;
          precAverageAmount = 18;
          tempMax -= 3.5;
        } else if (month >= 0 && month <= 1) { // some winter rainfall
          precProbability = 0.15;
          precAverageAmount = 4;
        } else {
          precProbability = 0.04;
          precAverageAmount = 0.5;
        }
        windSpeedMean = 11;
        break;

      case 'Chennai':
        // Very hot and humid. Northeast monsoon in Oct-Dec. Winter is warm.
        tempMax = 34 + seasonalFactor * 3.5; // 30.5 to 37.5
        tempMin = 24 + seasonalFactor * 3; // 21 to 27
        humidityMean = 78 + seasonalFactor * 5;
        if (month >= 9 && month <= 11) { // Oct-Dec Northeast Monsoon
          precProbability = 0.65;
          precAverageAmount = 28;
          tempMax -= 3;
        } else {
          precProbability = 0.12;
          precAverageAmount = 2;
        }
        windSpeedMean = 14;
        break;
    }

    // Add noise using normal distributions
    let finalTempMax = Math.round(randomNormal(tempMax, 1.8) * 10) / 10;
    let finalTempMin = Math.round(randomNormal(tempMin, 1.5) * 10) / 10;
    
    // Ensure logical order
    if (finalTempMin > finalTempMax - 2) {
      finalTempMin = finalTempMax - Math.round((Math.random() * 4 + 2) * 10) / 10;
    }

    // Add explicit anomalies and extreme weather events
    // Let's seed specific days to create a robust event
    if (city === 'Delhi') {
      // Heatwave extreme around late May (May 24-27 2026, dayOfYear around 345)
      if (month === 4 && day >= 24 && day <= 28) {
        finalTempMax += 6.5; // Push Delhi to 45-48°C range
        humidityMean -= 15;
      }
      // Cold Snap extreme around January (Jan 4-7 2026)
      if (month === 0 && day >= 4 && day <= 7) {
        finalTempMin -= 5.5; // Push Delhi to 1-3°C range
        finalTempMax -= 4;
      }
      // Heavy Rainfall extreme (~July 15)
      if (month === 6 && day === 15) {
        precProbability = 1.0;
        precAverageAmount = 85; // Heavy rain anomaly
      }
    } else if (city === 'Mumbai' && month === 6 && day === 26) {
      // Massive deluge anomaly in Mumbai (July 26)
      precProbability = 1.0;
      precAverageAmount = 140;
    }

    // Calculate precipitation
    let finalPrecipitation = 0;
    if (Math.random() < precProbability) {
      finalPrecipitation = Math.round(Math.max(0, randomNormal(precAverageAmount, precAverageAmount / 2)) * 10) / 10;
    }

    // Cap values to ranges
    let finalHumidityMax = Math.round(Math.min(99, Math.max(15, randomNormal(humidityMean + 10, 8))));
    let finalWindSpeed = Math.round(Math.max(2, randomNormal(windSpeedMean, 4)) * 10) / 10;

    // Extremely high wind/Storm event
    if (city === 'Chennai' && month === 10 && day === 16) {
      finalWindSpeed = 92.5; // Severe cyclone intensity
      finalPrecipitation = 110;
    }

    const calculatedAvgTemp = Math.round(((finalTempMax + finalTempMin) / 2) * 10) / 10;
    const tempRange = Math.round((finalTempMax - finalTempMin) * 10) / 10;
    const isRainy = finalPrecipitation > 2.5;

    // Determine representative weathercode (WMO code)
    // 0: Sunny, 1-3: Cloudy, 51-65: Rainy, 71-77: Snow (none here), 80-82: Showers, 95-99: Storms
    let weathercode = 0;
    if (finalPrecipitation > 10) {
      weathercode = finalWindSpeed > 35 ? 95 : 63; // heavy rain or storm
    } else if (finalPrecipitation > 2.5) {
      weathercode = 61; // light/mod rain
    } else if (finalPrecipitation > 0) {
      weathercode = 51; // drizzle
    } else if (finalHumidityMax > 85) {
      weathercode = 3; // overcast
    } else if (finalHumidityMax > 65) {
      weathercode = 2; // partly cloudy
    } else if (finalHumidityMax > 45) {
      weathercode = 1; // mainly clear
    } else {
      weathercode = 0; // clear sky
    }

    // Date formatting (YYYY-MM-DD)
    const dateStr = currentDate.toISOString().split('T')[0];
    
    // ISO Week number helper
    const target = new Date(currentDate.valueOf());
    const dayNr = (currentDate.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    }
    const weekNumber = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);

    records.push({
      date: dateStr,
      city,
      temp_max: finalTempMax,
      temp_min: finalTempMin,
      avg_temp: calculatedAvgTemp,
      temp_range: tempRange,
      precipitation: finalPrecipitation,
      humidity_max: finalHumidityMax,
      windspeed_max: finalWindSpeed,
      weathercode,
      season: getSeason(month, city),
      is_rainy: isRainy,
      month: month + 1,
      month_name: monthName,
      day_of_week: dayName,
      week_number: weekNumber
    });
  }

  return records;
}
