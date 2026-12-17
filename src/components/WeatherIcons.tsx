import type { WeatherIconKind } from '../data/chinaCities';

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
