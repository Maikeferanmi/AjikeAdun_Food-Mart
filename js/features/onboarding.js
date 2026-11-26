(function () {
  window.AjikeOnboarding = {
    slides: [
      {
        badge: 'Welcome to Ajike Adun',
        title: 'Authentic Nigerian Foodstuffs, Hand-Picked',
        desc: 'Shop high-grade unadulterated palm oil, stone-free garri, dry fish, fresh tubers, and native aromatics delivered crisp to your home.',
        image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
        highlight: '100% Farm Fresh'
      },
      {
        badge: 'Swift & Guaranteed',
        title: 'Express Delivery Across Lagos & Beyond',
        desc: 'Real-time dispatch to your doorstep within hours. Hygienically sealed bags and food-grade packaging that keeps everything fresh.',
        image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80',
        highlight: 'Same-day Dispatch'
      },
      {
        badge: 'Zero Sand, Maximum Taste',
        title: 'Hygienic Quality You Can Confidently Trust',
        desc: 'Skip the rowdy local market stress and bargaining. Enjoy spotless, rigorously inspected, de-stoned staples for your family soups.',
        image: 'https://images.unsplash.com/photo-1506368249639-73a05d6f6488?auto=format&fit=crop&w=800&q=80',
        highlight: 'Market Clean Guaranteed'
      }
    ],
    isComplete: function () {
      return localStorage.getItem('ajike_onboarded') === 'true';
    },
    complete: function () {
      localStorage.setItem('ajike_onboarded', 'true');
    },
    nextStep: function (step, totalSteps) {
      return Math.min(step + 1, totalSteps - 1);
    }
  };
})();
