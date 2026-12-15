(function () {
  'use strict';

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

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildCheckInUrl: buildCheckInUrl, isFullCheckInUrl: isFullCheckInUrl };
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
          if (locationSelect) {
            var code = input.value.trim();
            for (var i = 0; i < locationSelect.options.length; i++) {
              if (locationSelect.options[i].value === code) {
                locationSelect.value = code;
                break;
              }
            }
          }
        }
      });
    });
  });
}());
