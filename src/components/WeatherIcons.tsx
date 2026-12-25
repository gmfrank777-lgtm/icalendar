import type { WeatherIconKind } from '../data/chinaCities';

function Snowflake({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  const diag = Number((r * 0.72).toFixed(2));
  return (
    <g stroke={color} strokeWidth="1.6" strokeLinecap="round">
      <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} />
      <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} />
      <line x1={cx - diag} y1={cy - diag} x2={cx + diag} y2={cy + diag} />
      <line x1={cx + diag} y1={cy - diag} x2={cx - diag} y2={cy + diag} />
    </g>
  );
}

export function HeroWeatherIcon({ kind }: { kind: WeatherIconKind }) {
  if (kind === 'sunny') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroSunOnly" x1="18" y1="8" x2="46" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFD233" />
            <stop offset="1" stopColor="#F97316" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="28" r="15" fill="url(#heroSunOnly)" />
        <g stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round">
          <line x1="32" y1="5" x2="32" y2="9" />
          <line x1="32" y1="47" x2="32" y2="51" />
          <line x1="9" y1="28" x2="13" y2="28" />
          <line x1="51" y1="28" x2="55" y2="28" />
          <line x1="15.7" y1="11.7" x2="18.6" y2="14.6" />
          <line x1="45.4" y1="41.4" x2="48.3" y2="44.3" />
          <line x1="48.3" y1="11.7" x2="45.4" y2="14.6" />
          <line x1="18.6" y1="41.4" x2="15.7" y2="44.3" />
        </g>
      </svg>
    );
  }

  if (kind === 'snow') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroSnowCloud" x1="12" y1="8" x2="48" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#E1EFFB" />
            <stop offset="1" stopColor="#B8D4EE" />
          </linearGradient>
        </defs>
        <path
          d="M18 35H46C51.5228 35 56 30.5228 56 25C56 19.869 52.1355 15.6412 47.166 15.0685C45.5245 8.7082 39.7518 4 32.875 4C24.7308 4 18.125 10.6058 18.125 18.75C18.125 19.1187 18.1386 19.4841 18.1652 19.8458C13.5673 20.4911 10 24.4325 10 29.2C10 32.4033 12.5967 35 15.8 35H18Z"
          fill="url(#heroSnowCloud)"
          stroke="#B5CEE8"
          strokeWidth="1"
        />
        <Snowflake cx={21} cy={43} r={4.2} color="#0284C7" />
        <Snowflake cx={33} cy={47} r={4.6} color="#0EA5E9" />
        <Snowflake cx={45} cy={42} r={4.0} color="#0284C7" />
      </svg>
    );
  }

  if (kind === 'sleet') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroSleetCloud" x1="12" y1="8" x2="48" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#DCE8F5" />
            <stop offset="1" stopColor="#AEC7E8" />
          </linearGradient>
        </defs>
        <path
          d="M18 35H46C51.5228 35 56 30.5228 56 25C56 19.869 52.1355 15.6412 47.166 15.0685C45.5245 8.7082 39.7518 4 32.875 4C24.7308 4 18.125 10.6058 18.125 18.75C18.125 19.1187 18.1386 19.4841 18.1652 19.8458C13.5673 20.4911 10 24.4325 10 29.2C10 32.4033 12.5967 35 15.8 35H18Z"
          fill="url(#heroSleetCloud)"
          stroke="#B5CCE6"
          strokeWidth="1"
        />
        <path d="M22 39L19.8 45.8C19.4 46.8 20.2 48 21.3 48C22.4 48 23.1 46.8 22.8 45.8L22 39Z" fill="#2563EB" />
        <Snowflake cx={33} cy={45} r={4.2} color="#0284C7" />
        <path d="M44 39L41.8 45.8C41.4 46.8 42.2 48 43.3 48C44.4 48 45.1 46.8 44.8 45.8L44 39Z" fill="#3B82F6" />
      </svg>
    );
  }

  if (kind === 'thunder') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroThunderCloud" x1="12" y1="8" x2="48" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EEF4FA" />
            <stop offset="0.55" stopColor="#C4D5E8" />
            <stop offset="1" stopColor="#8FA9C7" />
          </linearGradient>
        </defs>
        <path
          d="M18 35H46C51.5228 35 56 30.5228 56 25C56 19.869 52.1355 15.6412 47.166 15.0685C45.5245 8.7082 39.7518 4 32.875 4C24.7308 4 18.125 10.6058 18.125 18.75C18.125 19.1187 18.1386 19.4841 18.1652 19.8458C13.5673 20.4911 10 24.4325 10 29.2C10 32.4033 12.5967 35 15.8 35H18Z"
          fill="url(#heroThunderCloud)"
          stroke="#95B0CF"
          strokeWidth="1"
        />
        <path
          d="M34.5 32L27.5 43H33L30.5 52.5L40.5 40H34.8L37.5 32H34.5Z"
          fill="#F59E0B"
          stroke="#D97706"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path d="M21 39L19 45C18.7 45.9 19.3 46.8 20.2 46.8C21.1 46.8 21.7 45.9 21.4 45L21 39Z" fill="#2563EB" />
        <path d="M46 39L44 45C43.7 45.9 44.3 46.8 45.2 46.8C46.1 46.8 46.7 45.9 46.4 45L46 39Z" fill="#2563EB" />
      </svg>
    );
  }

  if (kind === 'heavy-rain') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroHeavyRainCloud" x1="12" y1="8" x2="48" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F2F6FC" />
            <stop offset="0.55" stopColor="#C8DBEE" />
            <stop offset="1" stopColor="#93B2D6" />
          </linearGradient>
        </defs>
        <path
          d="M18 35H46C51.5228 35 56 30.5228 56 25C56 19.869 52.1355 15.6412 47.166 15.0685C45.5245 8.7082 39.7518 4 32.875 4C24.7308 4 18.125 10.6058 18.125 18.75C18.125 19.1187 18.1386 19.4841 18.1652 19.8458C13.5673 20.4911 10 24.4325 10 29.2C10 32.4033 12.5967 35 15.8 35H18Z"
          fill="url(#heroHeavyRainCloud)"
          stroke="#9BB8DA"
          strokeWidth="1"
        />
        <g strokeLinecap="round" strokeWidth="2.4">
          <line x1="21" y1="39" x2="17" y2="49" stroke="#1D4ED8" />
          <line x1="30" y1="39" x2="26" y2="51" stroke="#2563EB" />
          <line x1="39" y1="39" x2="35" y2="49" stroke="#1D4ED8" />
          <line x1="47" y1="39" x2="43" y2="50" stroke="#3B82F6" />
        </g>
      </svg>
    );
  }

  if (kind === 'rain') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroRainCloud" x1="12" y1="10" x2="46" y2="40" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#DCE8F5" />
            <stop offset="1" stopColor="#AEC7E8" />
          </linearGradient>
        </defs>
        <path
          d="M18 37H46C51.5228 37 56 32.5228 56 27C56 21.869 52.1355 17.6412 47.166 17.0685C45.5245 10.7082 39.7518 6 32.875 6C24.7308 6 18.125 12.6058 18.125 20.75C18.125 21.1187 18.1386 21.4841 18.1652 21.8458C13.5673 22.4911 10 26.4325 10 31.2C10 34.4033 12.5967 37 15.8 37H18Z"
          fill="url(#heroRainCloud)"
          stroke="#B5CCE6"
          strokeWidth="1"
        />
        <path d="M23 41L20.5 48.5C20.1 49.6 20.9 50.8 22 50.8C23.1 50.8 23.9 49.6 23.5 48.5L23 41Z" fill="#2563EB" />
        <path d="M35 42L32.5 49.5C32.1 50.6 32.9 51.8 34 51.8C35.1 51.8 35.9 50.6 35.5 49.5L35 42Z" fill="#3B82F6" />
        <path d="M45 40L43 46.2C42.7 47.1 43.3 48 44.2 48C45.1 48 45.7 47.1 45.4 46.2L45 40Z" fill="#2563EB" />
      </svg>
    );
  }

  if (kind === 'fog') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroFogCloud" x1="12" y1="8" x2="48" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.65" stopColor="#E4EDF5" />
            <stop offset="1" stopColor="#C4D4E4" />
          </linearGradient>
        </defs>
        <path
          d="M18 33H46C51.2 33 55.5 28.8 55.5 23.6C55.5 18.8 51.9 14.8 47.2 14.3C45.6 8.3 40.1 4 33.5 4C25.8 4 19.5 10.2 19.5 17.9C19.5 18.2 19.5 18.6 19.5 18.9C15.1 19.5 11.7 23.2 11.7 27.7C11.7 30.6 14.1 33 17 33H18Z"
          fill="url(#heroFogCloud)"
          stroke="#C2D2E2"
          strokeWidth="1"
        />
        <g strokeLinecap="round" strokeWidth="2.6">
          <line x1="14" y1="39.5" x2="50" y2="39.5" stroke="#94A3B8" />
          <line x1="19" y1="45" x2="53" y2="45" stroke="#B0BEC5" />
          <line x1="16" y1="50.5" x2="45" y2="50.5" stroke="#94A3B8" />
        </g>
      </svg>
    );
  }

  if (kind === 'overcast') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroOvercastBack" x1="22" y1="8" x2="52" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#E6EEF8" />
            <stop offset="1" stopColor="#BACDE3" />
          </linearGradient>
          <linearGradient id="heroOvercastFront" x1="12" y1="18" x2="42" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#DCE8F5" />
            <stop offset="1" stopColor="#B8CEE8" />
          </linearGradient>
        </defs>
        <path
          d="M28 34H50C54.4 34 58 30.4 58 26C58 21.9 54.9 18.5 50.9 18.1C49.6 13 45 9.2 39.5 9.2C33 9.2 27.7 14.5 27.7 21C27.7 21.3 27.7 21.6 27.8 21.9C24.1 22.4 21.2 25.5 21.2 29.4C21.2 31.9 23.3 34 25.8 34H28Z"
          fill="url(#heroOvercastBack)"
        />
        <path
          d="M17 45H44C49.5228 45 54 40.5228 54 35C54 29.869 50.1355 25.6412 45.166 25.0685C43.5245 18.7082 37.7518 14 30.875 14C22.7308 14 16.125 20.6058 16.125 28.75C16.125 29.1187 16.1386 29.4841 16.1652 29.8458C11.5673 30.4911 8 34.4325 8 39.2C8 42.4033 10.5967 45 13.8 45H17Z"
          fill="url(#heroOvercastFront)"
          stroke="#C2D5EA"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (kind === 'partly-sunny') {
    return (
      <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="heroPartlySun" x1="16" y1="8" x2="38" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFB800" />
            <stop offset="1" stopColor="#F97316" />
          </linearGradient>
          <linearGradient id="heroPartlyCloud" x1="20" y1="22" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#E2ECF8" />
            <stop offset="1" stopColor="#B9D0EE" />
          </linearGradient>
        </defs>
        <circle cx="27" cy="23" r="13.5" fill="url(#heroPartlySun)" />
        <path
          d="M23 46H47C51.4183 46 55 42.4183 55 38C55 33.8952 51.9084 30.513 47.9328 30.0548C46.6196 24.9666 42.0014 21.2 36.5 21.2C29.9846 21.2 24.7 26.4846 24.7 33C24.7 33.295 24.7109 33.5873 24.7322 33.8766C21.0538 34.3929 18.2 37.546 18.2 41.36C18.2 43.9226 20.2774 46 22.84 46H23Z"
          fill="url(#heroPartlyCloud)"
          stroke="#C8DAEE"
          strokeWidth="1"
        />
      </svg>
    );
  }

  return (
    <svg width="52" height="46" viewBox="0 0 64 56" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sunGrad" x1="34" y1="6" x2="54" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFB800" />
          <stop offset="1" stopColor="#F97316" />
        </linearGradient>
        <linearGradient id="cloudGrad" x1="12" y1="18" x2="42" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#E2ECF8" />
          <stop offset="1" stopColor="#B9D0EE" />
        </linearGradient>
      </defs>
      <circle cx="43" cy="18" r="12" fill="url(#sunGrad)" />
      <path
        d="M18 46H45C50.5228 46 55 41.5228 55 36C55 30.869 51.1355 26.6412 46.166 26.0685C44.5245 19.7082 38.7518 15 31.875 15C23.7308 15 17.125 21.6058 17.125 29.75C17.125 30.1187 17.1386 30.4841 17.1652 30.8458C12.5673 31.4911 9 35.4325 9 40.2C9 43.4033 11.5967 46 14.8 46H18Z"
        fill="url(#cloudGrad)"
        stroke="#C8DAEE"
        strokeWidth="1"
      />
    </svg>
  );
}

export function MiniWeatherIcon({ kind }: { kind: WeatherIconKind }) {
  if (kind === 'sunny') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <circle cx="14" cy="12" r="6.5" fill="#F59E0B" />
      </svg>
    );
  }

  if (kind === 'snow') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 15H20C22.2 15 24 13.2 24 11C24 8.9 22.4 7.2 20.4 7C19.7 4.4 17.3 2.5 14.5 2.5C11.2 2.5 8.5 5.2 8.5 8.5C6.5 8.8 5 10.5 5 12.5C5 13.9 6.1 15 7.5 15H8Z"
          fill="#E5F1FC"
          stroke="#9AC0E4"
          strokeWidth="0.8"
        />
        <g stroke="#0284C7" strokeWidth="1.2" strokeLinecap="round">
          <line x1="14" y1="17.2" x2="14" y2="22.8" />
          <line x1="11.2" y1="20" x2="16.8" y2="20" />
          <line x1="12" y1="18" x2="16" y2="22" />
          <line x1="16" y1="18" x2="12" y2="22" />
        </g>
        <circle cx="8.8" cy="19.5" r="1.2" fill="#38BDF8" />
        <circle cx="19.5" cy="19.2" r="1.2" fill="#38BDF8" />
      </svg>
    );
  }

  if (kind === 'sleet') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 15H20C22.2 15 24 13.2 24 11C24 8.9 22.4 7.2 20.4 7C19.7 4.4 17.3 2.5 14.5 2.5C11.2 2.5 8.5 5.2 8.5 8.5C6.5 8.8 5 10.5 5 12.5C5 13.9 6.1 15 7.5 15H8Z"
          fill="#DCE8F5"
          stroke="#9BBCE0"
          strokeWidth="0.8"
        />
        <path
          d="M11 16.5L9.8 20.5C9.5 21.2 10 22 10.8 22C11.5 22 12 21.2 11.7 20.5L11 16.5Z"
          fill="#2563EB"
        />
        <g stroke="#0284C7" strokeWidth="1.2" strokeLinecap="round">
          <line x1="17.5" y1="17.2" x2="17.5" y2="22.2" />
          <line x1="15" y1="19.7" x2="20" y2="19.7" />
          <line x1="15.8" y1="18" x2="19.2" y2="21.4" />
          <line x1="19.2" y1="18" x2="15.8" y2="21.4" />
        </g>
      </svg>
    );
  }

  if (kind === 'thunder') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 15H20C22.2 15 24 13.2 24 11C24 8.9 22.4 7.2 20.4 7C19.7 4.4 17.3 2.5 14.5 2.5C11.2 2.5 8.5 5.2 8.5 8.5C6.5 8.8 5 10.5 5 12.5C5 13.9 6.1 15 7.5 15H8Z"
          fill="#CBD9EA"
          stroke="#86A4C8"
          strokeWidth="0.8"
        />
        <path
          d="M15 13.5L11.5 18.8H14.2L13 23.2L18 17.2H15.2L16.5 13.5H15Z"
          fill="#F59E0B"
        />
      </svg>
    );
  }

  if (kind === 'heavy-rain') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 15H20C22.2 15 24 13.2 24 11C24 8.9 22.4 7.2 20.4 7C19.7 4.4 17.3 2.5 14.5 2.5C11.2 2.5 8.5 5.2 8.5 8.5C6.5 8.8 5 10.5 5 12.5C5 13.9 6.1 15 7.5 15H8Z"
          fill="#CEDFF2"
          stroke="#89AEDA"
          strokeWidth="0.8"
        />
        <g stroke="#1D4ED8" strokeWidth="1.5" strokeLinecap="round">
          <line x1="10.5" y1="17" x2="8.8" y2="21.8" />
          <line x1="15" y1="17" x2="13.3" y2="22.4" />
          <line x1="19.5" y1="17" x2="17.8" y2="21.8" />
        </g>
      </svg>
    );
  }

  if (kind === 'rain') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 16H20C22.2 16 24 14.2 24 12C24 9.9 22.4 8.2 20.4 8C19.7 5.4 17.3 3.5 14.5 3.5C11.2 3.5 8.5 6.2 8.5 9.5C6.5 9.8 5 11.5 5 13.5C5 14.9 6.1 16 7.5 16H8Z"
          fill="#DCE8F5"
          stroke="#9BBCE0"
          strokeWidth="0.8"
        />
        <path
          d="M15 17L13.5 21.5C13.2 22.2 13.7 23 14.5 23C15.3 23 15.8 22.2 15.5 21.5L15 17Z"
          fill="#2563EB"
        />
      </svg>
    );
  }

  if (kind === 'fog') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 14.5H20C22 14.5 23.6 12.9 23.6 10.9C23.6 9 22.2 7.4 20.3 7.2C19.6 4.8 17.4 3 14.8 3C11.7 3 9.2 5.5 9.2 8.6C7.3 8.9 5.8 10.5 5.8 12.4C5.8 13.6 6.8 14.5 8 14.5Z"
          fill="#E5EEF6"
          stroke="#B5C8DC"
          strokeWidth="0.8"
        />
        <g stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round">
          <line x1="6.5" y1="18" x2="21.5" y2="18" />
          <line x1="8.5" y1="21.2" x2="19.5" y2="21.2" />
        </g>
      </svg>
    );
  }

  if (kind === 'partly-sunny') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <circle cx="13" cy="11" r="6" fill="#F59E0B" />
        <path
          d="M11 20H21C22.7 20 24 18.7 24 17C24 15.4 22.8 14.1 21.2 13.9C20.6 11.9 18.8 10.5 16.6 10.5C14 10.5 11.8 12.6 11.8 15.2C10.2 15.5 9 16.8 9 18.4C9 19.3 9.7 20 10.6 20H11Z"
          fill="#DCE8F5"
          stroke="#9BBCE0"
          strokeWidth="0.8"
        />
      </svg>
    );
  }

  if (kind === 'overcast') {
    return (
      <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
        <path
          d="M8 19H20C22.2 19 24 17.2 24 15C24 12.9 22.4 11.2 20.4 11C19.7 8.4 17.3 6.5 14.5 6.5C11.2 6.5 8.5 9.2 8.5 12.5C6.5 12.8 5 14.5 5 16.5C5 17.9 6.1 19 7.5 19H8Z"
          fill="#DCE8F5"
          stroke="#9BBCE0"
          strokeWidth="0.8"
        />
      </svg>
    );
  }

  return (
    <svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
      <circle cx="19" cy="8" r="5" fill="#F59E0B" />
      <path
        d="M8 20H20C22.2 20 24 18.2 24 16C24 13.9 22.4 12.2 20.4 12C19.7 9.4 17.3 7.5 14.5 7.5C11.2 7.5 8.5 10.2 8.5 13.5C6.5 13.8 5 15.5 5 17.5C5 18.9 6.1 20 7.5 20H8Z"
        fill="#DCE8F5"
        stroke="#9BBCE0"
        strokeWidth="0.8"
      />
    </svg>
  );
}

export function PrecipDropletIcon({
  className = 'w-[8px] h-[10px] shrink-0',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 10 12"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 0.8C5 0.8 1.2 5.2 1.2 7.8C1.2 9.9 2.9 11.5 5 11.5C7.1 11.5 8.8 9.9 8.8 7.8C8.8 5.2 5 0.8 5 0.8Z" />
    </svg>
  );
}
