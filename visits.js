// Counts visits with GoatCounter, and runs the on/off button on privacy.html.
// The choice is saved under "skipgc", the name GoatCounter's own script also checks.
{
  const countingIsOff = () => {
    try {
      return localStorage.getItem('skipgc') === 't';
    } catch {
      return true; // The browser blocks saved settings, so a choice could not be remembered
    }
  };

  // Previews and local copies have a different address, so they are never counted
  if (location.hostname === 'richardlodder.com' && !countingIsOff()) {
    const counter = document.createElement('script');
    counter.async = true;
    counter.dataset.goatcounter = 'https://richardlodderai.goatcounter.com/count';
    counter.src = '/vendor/goatcounter.js'; // Our own copy, so nobody else can change what runs here
    document.body.append(counter);
  }

  const button = document.getElementById('counting-button');
  if (button) {
    const status = /** @type {HTMLElement} */ (document.getElementById('counting-status'));
    const show = () => {
      const off = countingIsOff();
      status.textContent = off ? "Visits from this browser aren't counted." : 'Visits from this browser are counted.';
      button.textContent = off ? 'Count my visits again' : "Don't count my visits";
    };
    button.addEventListener('click', () => {
      try {
        if (countingIsOff()) localStorage.removeItem('skipgc');
        else localStorage.setItem('skipgc', 't');
        show();
      } catch {
        status.textContent = "This browser blocks saved settings, so your visits aren't counted.";
        button.hidden = true;
      }
    });
    button.hidden = false;
    show();
  }
}
