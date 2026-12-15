(function () {
  'use strict';

  var WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  // The number between /check-in/ and the place code in a Bookaplace
  // link. It comes from the selected location; the full link can
  // still be pasted as the place code instead.
  function isFullCheckInUrl(input) {
    return /^https?:\/\//i.test(input)
      || /^bookaplace\.be\//i.test(input)
      || /^\/check-in\//i.test(input);
  }

  function normalizePlaceInput(input) {
    var text = String(input == null ? '' : input);
    if (text.indexOf('/') === -1) {
      return text.toUpperCase();
    }
    return text;
  }

  function buildCheckInUrl(placeInput, locationCode) {
    var input = normalizePlaceInput(String(placeInput == null ? '' : placeInput).trim());
    if (!input) {
      return null;
    }
    if (/^https?:\/\//i.test(input)) {
      return input.replace(/^https?/i, function (scheme) {
        return scheme.toLowerCase();
      });
    }
    if (/^bookaplace\.be\//i.test(input)) {
      return 'https://' + input;
    }
    if (/^\/check-in\//i.test(input)) {
      return 'https://bookaplace.be' + input;
    }
    var code = String(locationCode == null ? '' : locationCode).trim();
    if (!code || !/^[A-Za-z0-9-]+$/.test(code)) {
      return null;
    }
    return 'https://bookaplace.be/check-in/'
      + encodeURIComponent(code) + '/' + encodeURIComponent(input);
  }

  function getLocationCodeFromUrl(url) {
    var match = /\/check-in\/([^\/?#]+)\//i.exec(String(url == null ? '' : url));
    if (!match) {
      return null;
    }
    try {
      return decodeURIComponent(match[1]);
    } catch (err) {
      return match[1];
    }
  }

  function getHoursData() {
    if (typeof window !== 'undefined' && window.BOOKAPLACE_HOURS) {
      return window.BOOKAPLACE_HOURS;
    }
    if (typeof require === 'function') {
      try {
        return require('./hours-data.js');
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  var HOURS = getHoursData();

  function getBrusselsParts(date) {
    var formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Brussels',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
    var values = {};
    formatter.formatToParts(date).forEach(function (part) {
      values[part.type] = part.value;
    });
    return {
      weekday: WEEKDAY_SHORT.indexOf(values.weekday),
      date: values.year + '-' + values.month + '-' + values.day,
      minutes: parseInt(values.hour, 10) * 60 + parseInt(values.minute, 10)
    };
  }

  function toMinutes(hhmm) {
    var bits = String(hhmm).split(':');
    return parseInt(bits[0], 10) * 60 + parseInt(bits[1], 10);
  }

  function formatDateLabel(dateStr, weekday) {
    var bits = String(dateStr).split('-');
    return WEEKDAY_LONG[weekday] + ' ' + parseInt(bits[2], 10) + ' '
      + MONTH_LONG[parseInt(bits[1], 10) - 1];
  }

  function findNextOpening(hours, date) {
    var parts = getBrusselsParts(date);
    var bits = parts.date.split('-');
    var baseUtc = Date.UTC(parseInt(bits[0], 10), parseInt(bits[1], 10) - 1, parseInt(bits[2], 10), 12, 0, 0);
    for (var offset = 1; offset <= 15; offset++) {
      var candidate = getBrusselsParts(new Date(baseUtc + offset * 86400000));
      if ((hours.closed || []).indexOf(candidate.date) !== -1) {
        continue;
      }
      var range = hours.days[String(candidate.weekday)];
      if (!range) {
        continue;
      }
      return { date: candidate.date, weekday: candidate.weekday, openAt: range[0] };
    }
    return null;
  }

  // Returns open, closed or unknown for a location at a given time.
  // Unknown covers locations without published opening hours.
  function getOpenState(hours, date) {
    if (!hours || !hours.days) {
      return { status: 'unknown' };
    }
    var hasHours = Object.keys(hours.days).some(function (day) {
      return Boolean(hours.days[day]);
    });
    if (!hasHours) {
      return { status: 'unknown' };
    }
    var parts = getBrusselsParts(date);
    var closedDates = hours.closed || [];
    var isClosedDate = closedDates.indexOf(parts.date) !== -1;
    var range = isClosedDate ? null : hours.days[String(parts.weekday)];
    if (range) {
      var open = toMinutes(range[0]);
      var close = toMinutes(range[1]);
      if (parts.minutes < open) {
        return {
          status: 'closed',
          reason: 'before-open',
          opensAt: range[0],
          opensWeekday: parts.weekday,
          opensDate: parts.date,
          today: true
        };
      }
      if (parts.minutes < close) {
        return { status: 'open', closesAt: range[1] };
      }
    }
    var next = findNextOpening(hours, date);
    return {
      status: 'closed',
      reason: range ? 'after-close' : (isClosedDate ? 'holiday' : 'day-off'),
      opensAt: next ? next.openAt : null,
      opensWeekday: next ? next.weekday : null,
      opensDate: next ? next.date : null,
      today: false
    };
  }

  function describeOpens(state) {
    if (!state.opensAt) {
      return '';
    }
    if (state.today) {
      return 'today at ' + state.opensAt;
    }
    return formatDateLabel(state.opensDate, state.opensWeekday) + ' at ' + state.opensAt;
  }

  function formatOpenState(hours, state) {
    if (state.status === 'open') {
      return 'Open now, until ' + state.closesAt + '.';
    }
    if (state.status !== 'closed') {
      return '';
    }
    var opens = describeOpens(state);
    if (state.reason === 'before-open') {
      return opens ? 'Not open yet. Opens ' + opens + '.' : 'Not open yet.';
    }
    return opens ? 'Closed now. Opens ' + opens + '.' : 'Closed now.';
  }

  function formatClosedError(hours, state) {
    var name = hours && hours.name ? hours.name : 'This location';
    var opens = describeOpens(state);
    if (state.reason === 'before-open') {
      return name + ' is not open yet.' + (opens ? ' Opens ' + opens + '.' : '');
    }
    return name + ' is closed now.' + (opens ? ' Opens ' + opens + '.' : '');
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildCheckInUrl: buildCheckInUrl,
      isFullCheckInUrl: isFullCheckInUrl,
      normalizePlaceInput: normalizePlaceInput,
      getLocationCodeFromUrl: getLocationCodeFromUrl,
      getBrusselsParts: getBrusselsParts,
      getOpenState: getOpenState,
      formatOpenState: formatOpenState,
      formatClosedError: formatClosedError
    };
  }

  if (typeof document === 'undefined') {
    return;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('qr-form');
    var citySelect = document.getElementById('city');
    var locationSelect = document.getElementById('location');
    var placeInput = document.getElementById('placecode');
    var placeError = document.getElementById('placecode-error');
    var hoursStatus = document.getElementById('hours-status');
    var hoursError = document.getElementById('hours-error');
    var qrEmpty = document.getElementById('qr-empty');
    var qrCode = document.getElementById('qr-code');
    var qrResult = document.getElementById('qr-result');
    var qrUrl = document.getElementById('qr-url');
    var allLocationOptions = Array.prototype.slice.call(locationSelect.options);

    function showError(input, errorEl, message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }

    function clearError(input, errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
      input.removeAttribute('aria-invalid');
    }

    function clearErrors() {
      clearError(placeInput, placeError);
      clearError(locationSelect, hoursError);
    }

    function resetQr() {
      qrCode.innerHTML = '';
      qrCode.hidden = true;
      qrResult.hidden = true;
      qrEmpty.hidden = false;
    }

    function hoursForCode(code) {
      return HOURS && code ? HOURS[code] || null : null;
    }

    function updateHoursStatus() {
      var hours = hoursForCode(locationSelect.value);
      if (!hours) {
        hoursStatus.textContent = '';
        hoursStatus.removeAttribute('data-state');
        return null;
      }
      var state = getOpenState(hours, new Date());
      var text = formatOpenState(hours, state);
      hoursStatus.textContent = text;
      if (text) {
        hoursStatus.setAttribute('data-state', state.status);
      } else {
        hoursStatus.removeAttribute('data-state');
      }
      return state;
    }

    function fillLocationsForCity(preferredCode) {
      var city = citySelect.value;
      var current = preferredCode || locationSelect.value;
      var matches = allLocationOptions.filter(function (option) {
        return option.getAttribute('data-city') === city;
      });
      locationSelect.innerHTML = '';
      matches.forEach(function (option) {
        locationSelect.appendChild(option);
      });
      var keep = matches.some(function (option) {
        return option.value === current;
      });
      if (keep) {
        locationSelect.value = current;
      } else if (matches.length) {
        locationSelect.value = matches[0].value;
      }
    }

    citySelect.addEventListener('change', function () {
      fillLocationsForCity();
      clearError(locationSelect, hoursError);
      resetQr();
      updateHoursStatus();
    });

    locationSelect.addEventListener('change', function () {
      clearError(locationSelect, hoursError);
      resetQr();
      updateHoursStatus();
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearErrors();

      var place = normalizePlaceInput(placeInput.value.trim());
      placeInput.value = place;
      if (!place) {
        showError(placeInput, placeError, 'Enter your place code.');
        return;
      }

      var url = buildCheckInUrl(place, locationSelect.value);
      if (!url) {
        showError(placeInput, placeError, 'Enter your place code, or paste the full Bookaplace link.');
        return;
      }

      var code = getLocationCodeFromUrl(url) || locationSelect.value;
      var hours = hoursForCode(code);
      if (hours) {
        var state = getOpenState(hours, new Date());
        if (state.status === 'closed') {
          resetQr();
          showError(locationSelect, hoursError, formatClosedError(hours, state));
          updateHoursStatus();
          return;
        }
      }

      var qr;
      try {
        qr = qrcode(0, 'M');
        qr.addData(url, 'Byte');
        qr.make();
      } catch (err) {
        showError(placeInput, placeError, 'This input is too long for a QR code. Use just your place code.');
        return;
      }

      qrCode.innerHTML = qr.createSvgTag({
        cellSize: 8,
        margin: 24,
        scalable: true,
        alt: 'QR code for ' + url
      });
      qrCode.hidden = false;
      qrEmpty.hidden = true;
      qrResult.hidden = false;
      qrUrl.textContent = url;
      qrUrl.href = url;
    });

    placeInput.addEventListener('input', function () {
      var normalized = normalizePlaceInput(placeInput.value);
      if (normalized !== placeInput.value) {
        var caret = placeInput.selectionStart;
        placeInput.value = normalized;
        if (typeof caret === 'number' && placeInput.setSelectionRange) {
          placeInput.setSelectionRange(caret, caret);
        }
      }
      clearError(placeInput, placeError);
      resetQr();
    });

    fillLocationsForCity('20');
    updateHoursStatus();
    setInterval(updateHoursStatus, 30000);
  });
}());
