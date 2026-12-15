(function () {
  'use strict';

  var WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  // The value between /check-in/ and the place code. The location
  // selector sets it (default 20, Gent De Krook), and the Advanced
  // field can override it. The value is read on submit whether or
  // not Advanced is open.
  function isFullCheckInUrl(input) {
    return /^https?:\/\//i.test(input)
      || /^bookaplace\.be\//i.test(input)
      || /^\/check-in\//i.test(input);
  }

  function buildCheckInUrl(placeInput, locationCode) {
    var input = String(placeInput == null ? '' : placeInput).trim();
    if (!input) {
      return null;
    }
    if (/^https?:\/\//i.test(input)) {
      return input;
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
    var placeInput = document.getElementById('placecode');
    var locationSelect = document.getElementById('location');
    var locationInput = document.getElementById('locationcode');
    var placeError = document.getElementById('placecode-error');
    var locationError = document.getElementById('locationcode-error');
    var hoursStatus = document.getElementById('hours-status');
    var hoursError = document.getElementById('hours-error');
    var qrEmpty = document.getElementById('qr-empty');
    var qrCode = document.getElementById('qr-code');
    var qrResult = document.getElementById('qr-result');
    var qrUrl = document.getElementById('qr-url');

    function showError(input, errorEl, message) {
      var details = input.closest ? input.closest('details') : null;
      if (details) {
        details.open = true;
      }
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
      clearError(locationInput, locationError);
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
      var hours = hoursForCode(locationInput.value.trim());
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

    // The selector writes the location code into the Advanced field,
    // and a matching Advanced code writes back into the selector.
    // A code that is not in the list stays only in Advanced, so it
    // still works as an override on submit. Either way the effective
    // value read on submit is the Advanced field, passed unchanged
    // to buildCheckInUrl.
    function syncFromSelector() {
      locationInput.value = locationSelect.value;
      clearError(locationInput, locationError);
      clearError(locationSelect, hoursError);
      resetQr();
      updateHoursStatus();
    }

    if (locationSelect) {
      locationSelect.addEventListener('change', syncFromSelector);
      locationInput.value = locationSelect.value;
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearErrors();

      var place = placeInput.value.trim();
      if (!place) {
        showError(placeInput, placeError, 'Enter your place code.');
        return;
      }

      var url = buildCheckInUrl(place, locationInput.value);
      if (!url) {
        if (isFullCheckInUrl(place)) {
          showError(placeInput, placeError, 'This is not a valid link. Paste the full Bookaplace link, or just your place code.');
        } else {
          showError(locationInput, locationError, 'Enter the code from your link here, or put 20 back.');
        }
        return;
      }

      var code = getLocationCodeFromUrl(url) || locationInput.value.trim();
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

    [placeInput, locationInput].forEach(function (input) {
      input.addEventListener('input', function () {
        if (input === placeInput) {
          clearError(placeInput, placeError);
        } else {
          clearError(locationInput, locationError);
          clearError(locationSelect, hoursError);
          if (locationSelect) {
            var code = input.value.trim();
            for (var i = 0; i < locationSelect.options.length; i++) {
              if (locationSelect.options[i].value === code) {
                locationSelect.value = code;
                break;
              }
            }
          }
          resetQr();
          updateHoursStatus();
        }
      });
    });

    updateHoursStatus();
    setInterval(updateHoursStatus, 30000);
  });
}());
