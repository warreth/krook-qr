(function () {
  'use strict';

  // The value between /check-in/ and the place code. It is shown in its own
  // field with the value 20 so it stays visible and adjustable, because
  // what that number means is not certain.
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
    var placeInput = document.getElementById('plaatscode');
    var locationInput = document.getElementById('locatiecode');
    var placeError = document.getElementById('plaatscode-fout');
    var locationError = document.getElementById('locatiecode-fout');
    var qrEmpty = document.getElementById('qr-empty');
    var qrCode = document.getElementById('qr-code');
    var qrResult = document.getElementById('qr-result');
    var qrUrl = document.getElementById('qr-url');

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
      clearError(locationInput, locationError);
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearErrors();

      var place = placeInput.value.trim();
      if (!place) {
        showError(placeInput, placeError, 'Vul je plaatscode in.');
        return;
      }

      var url = buildCheckInUrl(place, locationInput.value);
      if (!url) {
        if (isFullCheckInUrl(place)) {
          showError(placeInput, placeError, 'Deze invoer is geen geldige link. Plak de volledige Bookaplace-link of alleen je plaatscode.');
        } else {
          showError(locationInput, locationError, 'Vul hier de code uit je link in, of zet er weer 20 in.');
        }
        return;
      }

      var qr;
      try {
        qr = qrcode(0, 'M');
        qr.addData(url, 'Byte');
        qr.make();
      } catch (err) {
        showError(placeInput, placeError, 'Deze invoer is te lang voor een QR-code. Gebruik alleen je plaatscode.');
        return;
      }

      qrCode.innerHTML = qr.createSvgTag({
        cellSize: 8,
        margin: 24,
        scalable: true,
        alt: 'QR-code voor ' + url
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
        }
      });
    });
  });
}());
