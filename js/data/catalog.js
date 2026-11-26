(function () {
  var catalog = {
    initialProducts: [
      
      {
        id: 'PRD-2',
        name: 'Pure Nsukka Palm Oil (5 Litres)',
        category: 'Oils & Fats',
        price: 14500,
        originalPrice: 16000,
        unit: '5L Keg',
        stock: 25,
        rating: 5.0,
        reviewsCount: 94,
        description: 'First-press, 100% unadulterated red palm oil directly from Nsukka rural palm mills. Low cholesterol, rich aroma, and natural deep red colour.',
        image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=600&q=80',
        featured: true,
        origin: 'Nsukka, Enugu'
      },
      {
        id: 'PRD-3',
        name: 'Premium Abuja Yams (Set of 3)',
        category: 'Tubers & Roots',
        price: 11000,
        originalPrice: 12500,
        unit: '3 Big Tubers',
        stock: 18,
        rating: 4.8,
        reviewsCount: 62,
        description: 'Dry, matured white yams. Pounded yam perfection that requires zero starch boosters. Fluffy and sweet when boiled or fried.',
        image: 'https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?auto=format&fit=crop&w=600&q=80',
        featured: true,
        origin: 'Bwari, Abuja'
      },
      {
        id: 'PRD-4',
        name: 'Oron Crayfish (Cleaned & Blown)',
        category: 'Dried Fish & Seafood',
        price: 6500,
        originalPrice: 7200,
        unit: 'Large Paint Rubber',
        stock: 30,
        rating: 4.9,
        reviewsCount: 81,
        description: 'Thoroughly blown and destoned coastal crayfish from Oron, Akwa Ibom. Sweet, strongly scented, and free from sand or unwanted shells.',
        image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80',
        featured: true,
        origin: 'Oron, Akwa Ibom'
      },
      {
        id: 'PRD-5',
        name: 'Oven-Dried Mangala Catfish',
        category: 'Dried Fish & Seafood',
        price: 13500,
        originalPrice: 15000,
        unit: 'Pack of 5 (Jumbo)',
        stock: 14,
        rating: 4.7,
        reviewsCount: 43,
        description: 'Hygienically kiln-dried farm-raised catfish. Completely sand-free, non-charcoal smoked, preserving authentic soup flavours.',
        image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=600&q=80',
        featured: false,
        origin: 'Kainji Lake Basin'
      },
      {
        id: 'PRD-6',
        name: 'Hand-Peeled Egusi (Melon Seeds)',
        category: 'Soups & Spices',
        price: 5200,
        originalPrice: 6000,
        unit: '1kg Pack',
        stock: 35,
        rating: 4.8,
        reviewsCount: 52,
        description: 'Grade A hand-peeled white egusi melon seeds. High oil content, naturally dried to guarantee luscious lumps in your Nigerian soups.',
        image: 'https://images.unsplash.com/photo-1514733670139-4d87a1941d55?auto=format&fit=crop&w=600&q=80',
        featured: true,
        origin: 'Nasarawa State'
      },
      {
        id: 'PRD-7',
        name: 'Fresh Scotch Bonnet (Ata Rodo)',
        category: 'Fresh Vegetables & Peppers',
        price: 3500,
        originalPrice: 4000,
        unit: 'Half Basket',
        stock: 20,
        rating: 4.6,
        reviewsCount: 39,
        description: 'Vibrant, fiery red peppers hand-picked fresh from Jos farms every 48 hours. Intense heat and distinctive local flavor.',
        image: 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=600&q=80',
        featured: false,
        origin: 'Jos, Plateau'
      },
      {
        id: 'PRD-8',
        name: 'Sweet Honey Beans (Oloyin)',
        category: 'Grains & Flours',
        price: 9800,
        originalPrice: 10500,
        unit: '5kg Cleaned Bag',
        stock: 28,
        rating: 4.9,
        reviewsCount: 75,
        description: 'Naturally sweet Nigerian brown honey beans. Pre-cleaned, stone-free, cooks rapidly and tenderly without gas-heavy cooking times.',
        image: 'https://images.unsplash.com/photo-1551462147-37885acc36f1?auto=format&fit=crop&w=600&q=80',
        featured: false,
        origin: 'Maiduguri, Borno'
      }
    ]
  };
  if (typeof window !== 'undefined') window.AjikeCatalog = catalog;
  if (typeof module !== 'undefined' && module.exports) module.exports = catalog;
})();
