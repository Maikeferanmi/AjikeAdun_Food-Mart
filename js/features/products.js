(function () {
  window.AjikeProducts = {
    getVariants: function (product) {
      if (Array.isArray(product.variants) && product.variants.length) {
        return product.variants;
      }
      if (product.unit && Number(product.price) > 0) {
        return [{ unit: product.unit, price: Number(product.price) }];
      }
      return [];
    },
    getStartingPrice: function (product) {
      var variants = window.AjikeProducts.getVariants(product);
      return variants.length
        ? Math.min.apply(null, variants.map(function (variant) { return Number(variant.price); }))
        : Number(product.price) || 0;
    },
    normalizeVariants: function (variants) {
      return variants.map(function (variant) {
        return {
          unit: variant.unit.trim(),
          price: Number(variant.price)
        };
      });
    },
    prepareImage: async function (file) {
      var imageUrl = URL.createObjectURL(file);
      try {
        var image = await new Promise(function (resolve, reject) {
          var loadedImage = new Image();
          loadedImage.onload = function () { resolve(loadedImage); };
          loadedImage.onerror = function () {
            reject(new Error('The selected image could not be loaded.'));
          };
          loadedImage.src = imageUrl;
        });
        var maxDimension = 800;
        var scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        var context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable in this browser.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.8);
      } finally {
        URL.revokeObjectURL(imageUrl);
      }
    }
  };
})();
