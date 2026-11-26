const { useState, useEffect, useMemo, useRef } = React;
const APP_VIEWS = window.AjikeNavigation.views;
const STORE_PICKUP_ADDRESS = 'No 12 Anuoluwapo shopping complex, Kasunmu junction, Akala express, Ibadan.';

const Icon = ({ name, className }) => (
  <span aria-hidden="true" dangerouslySetInnerHTML={{
    __html: window.AjikeIconRenderer.svg(name, className)
  }} />
);

const createEmptyProductForm = () => ({
  name: '',
  category: 'Grains & Flours',
  variants: [{ unit: '', price: '' }],
  stock: '',
  description: '',
  image: '',
  origin: ''
});

const createEmptyAnnouncementForm = () => ({
  heading: '',
  description: '',
  image: '',
  buttonText: '',
  destination: '',
  active: true,
  featured: false
});

const PromotionalBanner = ({ announcements, index, onClose, onSelect }) => {
  if (!announcements.length) return null;
  const announcement = announcements[index % announcements.length];
  const externalLink = announcement.destination.startsWith('https://');

  return (
    <aside className="promotional-banner order-first self-start lg:sticky lg:top-24 lg:order-last">
      <div key={announcement.id} className="promotional-banner__slide relative grid grid-cols-[6rem_minmax(0,1fr)] overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-sm lg:flex lg:flex-col">
        <img
          src={announcement.image}
          alt=""
          className="h-full min-h-32 w-full object-cover lg:h-40 lg:min-h-0"
        />
        <div className="min-w-0 p-3 pr-9 lg:p-4 lg:pr-4">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-brand-600">
            Ajike Adun promotion
          </span>
          <h2 className="line-clamp-2 text-sm font-extrabold leading-snug text-brand-900 lg:text-base">
            {announcement.heading}
          </h2>
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600 lg:mt-2 lg:text-xs">
            {announcement.description}
          </p>
          <a
            href={announcement.destination}
            target={externalLink ? '_blank' : undefined}
            rel={externalLink ? 'noopener noreferrer' : undefined}
            className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-700 px-3 py-1.5 text-[10px] font-bold text-white transition hover:bg-brand-800 lg:mt-4 lg:text-xs"
          >
            {announcement.buttonText}
            <Icon name="arrow-right" className="h-3 w-3" />
          </a>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close promotion"
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-500 shadow-sm hover:text-brand-800"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
      {announcements.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5" aria-label="Promotional announcements">
          {announcements.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(itemIndex)}
              aria-label={`Show promotion ${itemIndex + 1}`}
              aria-current={itemIndex === index ? 'true' : undefined}
              className={`h-1.5 rounded-full transition-all ${
                itemIndex === index ? 'w-5 bg-brand-700' : 'w-1.5 bg-brand-200 hover:bg-brand-400'
              }`}
            />
          ))}
        </div>
      )}
    </aside>
  );
};

    // --- INITIAL DATA & SEED ITEMS ---
    // --- MAIN REACT APPLICATION COMPONENT ---
    function App() {
      // App State
      const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === '/admin';
      const [onboardingDone, setOnboardingDone] = useState(() => {
        return window.AjikeOnboarding.isComplete();
      });
      const [onboardingStep, setOnboardingStep] = useState(0);

      // The server only serves /admin after validating an administrator session.
      const [currentView, setCurrentView] = useState(isAdminRoute ? APP_VIEWS.ADMIN : APP_VIEWS.STORE);
      const [selectedProduct, setSelectedProduct] = useState(null);
      const [selectedVariant, setSelectedVariant] = useState(null);
      const [selectedVariantByProduct, setSelectedVariantByProduct] = useState({});
      const [adminSession, setAdminSession] = useState(null);
      const [adminCsrfToken, setAdminCsrfToken] = useState('');
      const [adminLoading, setAdminLoading] = useState(isAdminRoute);
      const [adminOrders, setAdminOrders] = useState([]);
      const [paymentDetails, setPaymentDetails] = useState({ bankName: '', accountName: '', accountNumber: '' });
      const [adminPaymentDetails, setAdminPaymentDetails] = useState({ bankName: '', accountName: '', accountNumber: '' });
      const [adminAnnouncements, setAdminAnnouncements] = useState([]);
      const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
      const [announcementForm, setAnnouncementForm] = useState(createEmptyAnnouncementForm);
      const [legacyDataAvailable, setLegacyDataAvailable] = useState(false);
      const [isImportingLegacy, setIsImportingLegacy] = useState(false);

      // Data states
      const [products, setProducts] = useState(window.AjikeCatalog.initialProducts);
      const productGridRef = useRef(null);
      const [publicAnnouncements, setPublicAnnouncements] = useState([]);
      const [announcementIndex, setAnnouncementIndex] = useState(0);
      const [announcementDismissed, setAnnouncementDismissed] = useState(false);
      const announcementSnapshot = useRef('');
      const [cart, setCart] = useState(() => {
        const saved = localStorage.getItem('ajike_cart');
        return saved ? JSON.parse(saved) : [];
      });
      const [wishlist, setWishlist] = useState(() => {
        const saved = localStorage.getItem('ajike_wishlist');
        return saved ? JSON.parse(saved) : [];
      });
      const [orders, setOrders] = useState(() => {
        const saved = localStorage.getItem('ajike_orders');
        return saved ? JSON.parse(saved) : [];
      });

      // Filter & Search states
      const [activeCategory, setActiveCategory] = useState('All');
      const [searchQuery, setSearchQuery] = useState('');
      const [sortBy, setSortBy] = useState('popular');

      // Checkout form
      const [checkoutForm, setCheckoutForm] = useState({
        fullName: '',
        phone: '',
        fulfillmentMethod: 'delivery',
        address: '',
        deliveryFeeConfirmed: false,
        senderAccountName: '',
        notes: '',
        couponCode: ''
      });
      const [couponApplied, setCouponApplied] = useState(false);
      const [couponError, setCouponError] = useState('');
      const [isPaying, setIsPaying] = useState(false);
      const [paymentReceipt, setPaymentReceipt] = useState(null);
      const [orderSuccessModal, setOrderSuccessModal] = useState(null);

      // Toast feedback
      const [toastMessage, setToastMessage] = useState(null);

      // Admin State
      const [adminTab, setAdminTab] = useState('products');
      const [editingProductId, setEditingProductId] = useState(null);
      const [newProduct, setNewProduct] = useState(createEmptyProductForm);
      const [productFormError, setProductFormError] = useState('');

      const saveProduct = async () => {
        const variants = window.AjikeProducts.normalizeVariants(newProduct.variants);
        const invalidVariant = variants.some(variant =>
          !variant.unit || !Number.isFinite(variant.price) || variant.price <= 0
        );
        const variantNames = variants.map(variant => variant.unit.toLowerCase());
        if (!newProduct.name.trim() || !newProduct.description.trim() ||
          !variants.length || invalidVariant) {
          setProductFormError('Please provide a name, description, and a size with a valid price.');
          return;
        }
        if (new Set(variantNames).size !== variantNames.length) {
          setProductFormError('Each size must have a unique name.');
          return;
        }
        setProductFormError('');

        const defaultVariant = variants[0];
        const productDetails = {
          name: newProduct.name.trim(),
          category: newProduct.category,
          variants,
          price: defaultVariant.price,
          originalPrice: defaultVariant.price,
          unit: defaultVariant.unit,
          stock: newProduct.stock === '' ? 20 : Number(newProduct.stock),
          description: newProduct.description.trim(),
          image: newProduct.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80'
        };

        try {
          if (editingProductId) {
            const updated = await window.AjikeAuthentication.requestAdmin(
              `/products/${encodeURIComponent(editingProductId)}`,
              adminCsrfToken,
              { method: 'PUT', body: productDetails }
            );
            setProducts(current => current.map(product =>
              product.id === editingProductId ? updated : product
            ));
            showToast('Foodstuff updated successfully');
          } else {
            const created = await window.AjikeAuthentication.requestAdmin(
              '/products',
              adminCsrfToken,
              { method: 'POST', body: productDetails }
            );
            setProducts(current => [created, ...current]);
            showToast('Product added to market listing!');
          }
        } catch (error) {
          showToast(error.message);
          return;
        }

        setEditingProductId(null);
        setNewProduct(createEmptyProductForm());
      };

      const saveAnnouncement = async () => {
        const details = {
          ...announcementForm,
          heading: announcementForm.heading.trim(),
          description: announcementForm.description.trim(),
          buttonText: announcementForm.buttonText.trim(),
          destination: announcementForm.destination.trim()
        };
        if (!details.heading || !details.description || !details.buttonText ||
            !details.destination || !details.image) {
          showToast('Add a heading, description, image, button text, and destination link.');
          return;
        }

        try {
          const saved = await window.AjikeAuthentication.requestAdmin(
            editingAnnouncementId
              ? `/announcements/${encodeURIComponent(editingAnnouncementId)}`
              : '/announcements',
            adminCsrfToken,
            { method: editingAnnouncementId ? 'PUT' : 'POST', body: details }
          );
          setAdminAnnouncements(current => {
            const next = editingAnnouncementId
              ? current.map(item => item.id === saved.id ? saved : item)
              : [...current, saved];
            return next
              .map(item => saved.featured && item.id !== saved.id
                ? { ...item, featured: false }
                : item)
              .sort((a, b) => Number(b.featured) - Number(a.featured));
          });
          setEditingAnnouncementId(null);
          setAnnouncementForm(createEmptyAnnouncementForm());
          showToast(editingAnnouncementId ? 'Announcement updated.' : 'Announcement added.');
        } catch (error) {
          showToast(error.message);
        }
      };

      const savePaymentDetails = async event => {
        event.preventDefault();
        try {
          const saved = await window.AjikeAuthentication.requestAdmin(
            '/payment-details',
            adminCsrfToken,
            { method: 'PUT', body: adminPaymentDetails }
          );
          setAdminPaymentDetails(saved);
          setPaymentDetails(saved);
          showToast('Bank transfer details saved.');
        } catch (error) {
          showToast(error.message);
        }
      };

      // Persist critical state
      useEffect(() => {
        localStorage.setItem('ajike_cart', JSON.stringify(cart));
      }, [cart]);

      useEffect(() => {
        localStorage.setItem('ajike_wishlist', JSON.stringify(wishlist));
      }, [wishlist]);

      useEffect(() => {
        localStorage.setItem('ajike_orders', JSON.stringify(orders));
      }, [orders]);

      const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3000);
      };

      useEffect(() => {
        if (currentView !== APP_VIEWS.ORDERS) return;
        const trackedOrders = orders.filter(order => order.trackingToken);
        if (!trackedOrders.length) return;
        let active = true;
        let errorShown = false;
        const refreshStatuses = async () => {
          try {
            const updates = await Promise.all(trackedOrders.map(async order => {
              const response = await fetch(
                `/api/orders/${encodeURIComponent(order.id)}/status`,
                { headers: { 'X-Order-Tracking-Token': order.trackingToken } }
              );
              if (!response.ok) throw new Error('Order status could not be refreshed.');
              return response.json();
            }));
            if (!active) return;
            setOrders(current => {
              let changed = false;
              const nextOrders = current.map(order => {
                const update = updates.find(item => item.id === order.id);
                if (!update || (order.status === update.status &&
                    order.paymentStatus === update.paymentStatus &&
                    order.date === update.date && order.riderName === update.riderName)) {
                  return order;
                }
                changed = true;
                return {
                  ...order,
                  status: update.status,
                  paymentStatus: update.paymentStatus,
                  date: update.date,
                  riderName: update.riderName
                };
              });
              return changed ? nextOrders : current;
            });
          } catch (error) {
            if (active && !errorShown) {
              errorShown = true;
              showToast(error.message);
            }
          }
        };
        refreshStatuses();
        const interval = setInterval(refreshStatuses, 15000);
        return () => {
          active = false;
          clearInterval(interval);
        };
      }, [currentView, orders]);

      useEffect(() => {
        if (isAdminRoute) return;
        let active = true;
        let errorShown = false;
        const refreshProducts = async () => {
          try {
            const response = await fetch('/api/products');
            if (!response.ok) throw new Error('The store catalog could not be loaded.');
            const serverProducts = await response.json();
            errorShown = false;
            if (active) setProducts(serverProducts);
          } catch (error) {
            if (active && !errorShown) {
              errorShown = true;
              showToast(error.message);
            }
          }
        };
        const refreshWhenVisible = () => {
          if (document.visibilityState === 'visible') refreshProducts();
        };
        refreshProducts();
        const interval = setInterval(refreshProducts, 30000);
        window.addEventListener('focus', refreshProducts);
        document.addEventListener('visibilitychange', refreshWhenVisible);
        return () => {
          active = false;
          clearInterval(interval);
          window.removeEventListener('focus', refreshProducts);
          document.removeEventListener('visibilitychange', refreshWhenVisible);
        };
      }, [isAdminRoute]);

      useEffect(() => {
        if (isAdminRoute) return;
        let active = true;
        fetch('/api/payment-details')
          .then(response => {
            if (!response.ok) {
              const issue = response.status === 404
                ? 'Stop the old server and run npm start again.'
                : `The server returned HTTP ${response.status}.`;
              throw new Error(`Bank transfer details could not be loaded. ${issue}`);
            }
            return response.json();
          })
          .then(details => {
            if (active) setPaymentDetails(details);
          })
          .catch(error => {
            if (active) showToast(error.message);
          });
        return () => { active = false; };
      }, [isAdminRoute]);

      useEffect(() => {
        if (isAdminRoute || currentView !== APP_VIEWS.STORE) return;
        let active = true;
        const refreshAnnouncements = async () => {
          try {
            const response = await fetch('/api/announcements', { cache: 'no-cache' });
            if (!response.ok) throw new Error('Promotional announcements could not be loaded.');
            const announcements = await response.json();
            if (!Array.isArray(announcements)) {
              throw new Error('Promotional announcements returned an invalid response.');
            }
            if (!active) return;
            const snapshot = JSON.stringify(announcements);
            if (snapshot !== announcementSnapshot.current) {
              announcementSnapshot.current = snapshot;
              setPublicAnnouncements(announcements);
              setAnnouncementIndex(0);
              setAnnouncementDismissed(false);
            }
          } catch (error) {
            if (active) console.error(error);
          }
        };
        refreshAnnouncements();
        const interval = setInterval(refreshAnnouncements, 45000);
        return () => {
          active = false;
          clearInterval(interval);
        };
      }, [isAdminRoute, currentView]);

      useEffect(() => {
        if (isAdminRoute || currentView !== APP_VIEWS.STORE ||
            announcementDismissed || publicAnnouncements.length < 2) return;
        const interval = setInterval(() => {
          setAnnouncementIndex(current => (current + 1) % publicAnnouncements.length);
        }, 6000);
        return () => clearInterval(interval);
      }, [isAdminRoute, currentView, announcementDismissed, publicAnnouncements.length]);

      useEffect(() => {
        if (!isAdminRoute) return;
        let active = true;
        window.AjikeAuthentication.getAdminSession()
          .then(async session => {
            if (!active) return;
            setAdminSession(session.user);
            setAdminCsrfToken(session.csrfToken);
            setAdminLoading(false);
            setLegacyDataAvailable(
              localStorage.getItem('ajike_legacy_admin_imported') !== 'true' &&
              Boolean(localStorage.getItem('ajike_products') || localStorage.getItem('ajike_orders'))
            );
            try {
              const [serverProducts, serverOrders, serverAnnouncements, bankDetails] = await Promise.all([
                window.AjikeAuthentication.requestAdmin('/products', session.csrfToken),
                window.AjikeAuthentication.requestAdmin('/orders', session.csrfToken),
                window.AjikeAuthentication.requestAdmin('/announcements', session.csrfToken),
                window.AjikeAuthentication.requestAdmin('/payment-details', session.csrfToken)
              ]);
              if (active) {
                setProducts(serverProducts);
                setAdminOrders(serverOrders);
                setAdminAnnouncements(serverAnnouncements);
                setAdminPaymentDetails(bankDetails);
              }
            } catch (error) {
              if (active) showToast(error.message);
            }
          })
          .catch(error => {
            if (!active) return;
            if (error.status === 401) {
              window.location.replace('/admin/login');
              return;
            }
            setAdminLoading(false);
            showToast(error.message);
          });
        return () => { active = false; };
      }, [isAdminRoute]);

      const logoutAdmin = async () => {
        try {
          await window.AjikeAuthentication.logout(adminCsrfToken);
          window.location.replace('/admin/login');
        } catch (error) {
          showToast(error.message);
        }
      };

      const importLegacyData = async () => {
        setIsImportingLegacy(true);
        try {
          const legacyProducts = JSON.parse(localStorage.getItem('ajike_products') || '[]');
          const legacyOrders = JSON.parse(localStorage.getItem('ajike_orders') || '[]');
          const result = await window.AjikeAuthentication.requestAdmin(
            '/import-legacy-data',
            adminCsrfToken,
            { method: 'POST', body: { products: legacyProducts, orders: legacyOrders } }
          );
          const [serverProducts, serverOrders] = await Promise.all([
            window.AjikeAuthentication.requestAdmin('/products', adminCsrfToken),
            window.AjikeAuthentication.requestAdmin('/orders', adminCsrfToken)
          ]);
          setProducts(serverProducts);
          setAdminOrders(serverOrders);
          const trackingTokens = new Map(result.trackingTokens.map(item => [item.id, item.token]));
          if (trackingTokens.size) {
            setOrders(current => current.map(order => trackingTokens.has(order.id)
              ? { ...order, trackingToken: trackingTokens.get(order.id) }
              : order
            ));
          }
          localStorage.removeItem('ajike_products');
          localStorage.setItem('ajike_legacy_admin_imported', 'true');
          setLegacyDataAvailable(false);
          showToast(`Imported ${result.productCount} products and ${result.orderCount} orders.`);
        } catch (error) {
          showToast(error.message);
        } finally {
          setIsImportingLegacy(false);
        }
      };

      const completeOnboarding = () => {
        window.AjikeOnboarding.complete();
        setOnboardingDone(true);
      };

      const openProductDetails = (product) => {
        setSelectedProduct(product);
        setSelectedVariant(window.AjikeProducts.getVariants(product)[0] || null);
      };

      // Cart Functions
      const availableStockFor = productId => {
        const product = products.find(item => item.id === productId);
        return product ? Number(product.stock) || 0 : 0;
      };

      const cartQuantityFor = productId => cart
        .filter(item => item.id === productId)
        .reduce((total, item) => total + item.quantity, 0);

      const addToCart = (product, qty = 1, variant) => {
        const availableStock = availableStockFor(product.id);
        const quantityInCart = cartQuantityFor(product.id);
        if (availableStock < 1) {
          showToast(`${product.name} is sold out.`);
          return;
        }
        if (quantityInCart + qty > availableStock) {
          showToast(`Only ${availableStock} of ${product.name} are currently available.`);
          return;
        }
        const chosenVariant = variant || window.AjikeProducts.getVariants(product)[0];
        const cartProduct = chosenVariant
          ? { ...product, unit: chosenVariant.unit, price: chosenVariant.price }
          : product;
        setCart(prev => window.AjikeCart.addItem(prev, cartProduct, qty));
        showToast(`Added ${product.name} to cart!`);
      };

      const reorderOrder = order => {
        let updatedCart = cart;
        let addedItems = 0;
        const unavailableItems = [];

        order.items.forEach(orderItem => {
          const productId = orderItem.productId || orderItem.id;
          const product = products.find(item => item.id === productId);
          const variant = product && window.AjikeProducts.getVariants(product)
            .find(item => item.unit === orderItem.unit);
          const quantity = Number(orderItem.quantity);
          const availableStock = product ? Number(product.stock) || 0 : 0;
          const quantityInCart = product
            ? updatedCart
              .filter(item => item.id === product.id)
              .reduce((total, item) => total + item.quantity, 0)
            : 0;

          if (!product || !variant || !Number.isSafeInteger(quantity) || quantity < 1 ||
              quantityInCart + quantity > availableStock) {
            unavailableItems.push(orderItem.name);
            return;
          }

          updatedCart = window.AjikeCart.addItem(updatedCart, {
            ...product,
            unit: variant.unit,
            price: variant.price
          }, quantity);
          addedItems += quantity;
        });

        if (!addedItems) {
          showToast('No items from this order are currently available to reorder.');
          return;
        }

        setCart(updatedCart);
        setCurrentView(APP_VIEWS.CART);
        showToast(unavailableItems.length
          ? `Added available items. Unavailable or out-of-stock items were skipped: ${unavailableItems.join(', ')}.`
          : 'Your previous order has been added to the cart.');
      };

      const updateCartQuantity = (id, delta) => {
        if (delta > 0) {
          const item = cart.find(cartItem => window.AjikeCart.keyFor(cartItem) === id);
          if (item) {
            const availableStock = availableStockFor(item.id);
            const quantityInCart = cartQuantityFor(item.id);
            if (quantityInCart + delta > availableStock) {
              showToast(`Only ${availableStock} of ${item.name} are currently available.`);
              return;
            }
          }
        }
        setCart(prev => window.AjikeCart.updateQuantity(prev, id, delta));
      };

      const removeFromCart = (id) => {
        setCart(prev => window.AjikeCart.removeItem(prev, id));
        showToast('Item removed from cart');
      };

      const toggleWishlist = (productId) => {
        setWishlist(prev => {
          const isSaved = window.AjikeWishlist.has(prev, productId);
          showToast(isSaved ? 'Removed from Wishlist' : 'Saved to Wishlist!');
          return window.AjikeWishlist.toggle(prev, productId);
        });
      };

      const cartSubtotal = useMemo(() => {
        return window.AjikeCart.subtotal(cart);
      }, [cart]);

      const appliedDiscount = window.AjikePromotions.discountFor(cartSubtotal, couponApplied);
      const cartTotal = useMemo(() => {
        return Math.max(0, cartSubtotal - appliedDiscount);
      }, [cartSubtotal, appliedDiscount]);

      const handleApplyCoupon = (e) => {
        e.preventDefault();
        const code = checkoutForm.couponCode.trim().toUpperCase();
        if (window.AjikePromotions.isValid(code)) {
          setCouponApplied(true);
          setCouponError('');
          showToast('10% discount coupon applied!');
        } else {
          setCouponApplied(false);
          setCouponError('Invalid promo code.');
        }
      };

      const submitBankTransferOrder = async () => {
        if (!window.AjikeCheckout.hasDeliveryDetails(checkoutForm)) {
          alert(checkoutForm.fulfillmentMethod === 'pickup'
            ? 'Please fill out your name and phone number.'
            : 'Please fill out your name, phone number, and delivery address.');
          return;
        }
        if (checkoutForm.fulfillmentMethod === 'delivery' && !checkoutForm.deliveryFeeConfirmed) {
          showToast('Contact the store to confirm your delivery fee before transferring.');
          return;
        }
        if (!checkoutForm.senderAccountName.trim()) {
          showToast('Enter the name on the account you transferred from.');
          return;
        }
        if (!paymentDetails.bankName || !paymentDetails.accountName || !paymentDetails.accountNumber) {
          showToast('Bank transfer details are not available. Please contact the store.');
          return;
        }
        if (!paymentReceipt) {
          showToast('Upload your bank transfer receipt to place the order.');
          return;
        }
        setIsPaying(true);
        try {
          const formData = new FormData();
          formData.append('order', JSON.stringify({
            customer: checkoutForm.fullName,
            phone: checkoutForm.phone,
            fulfillmentMethod: checkoutForm.fulfillmentMethod,
            address: checkoutForm.fulfillmentMethod === 'delivery' ? checkoutForm.address : '',
            senderAccountName: checkoutForm.senderAccountName,
            items: cart.map(item => ({
              productId: item.id,
              unit: item.unit,
              quantity: item.quantity
            })),
            couponCode: couponApplied ? checkoutForm.couponCode : ''
          }));
          formData.append('receipt', paymentReceipt);
          const response = await fetch('/api/orders', {
            method: 'POST',
            credentials: 'same-origin',
            body: formData
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || 'The order could not be submitted.');
          setOrders(prev => [payload, ...prev]);
          setCart([]);
          setCouponApplied(false);
          setPaymentReceipt(null);
          setOrderSuccessModal(payload);
        } catch (error) {
          showToast(error.message || 'The order could not be submitted.');
        } finally {
          setIsPaying(false);
        }
      };

      const copyAccountNumber = async () => {
        const copyWithFallback = () => {
          const temporaryInput = document.createElement('textarea');
          temporaryInput.value = paymentDetails.accountNumber;
          temporaryInput.setAttribute('readonly', '');
          temporaryInput.style.position = 'fixed';
          temporaryInput.style.opacity = '0';
          document.body.appendChild(temporaryInput);
          let copied = false;
          try {
            temporaryInput.select();
            copied = document.execCommand('copy');
          } finally {
            temporaryInput.remove();
          }
          if (!copied) throw new Error('Clipboard copy failed.');
        };

        try {
          if (!navigator.clipboard || !navigator.clipboard.writeText) {
            copyWithFallback();
          } else {
            try {
              await navigator.clipboard.writeText(paymentDetails.accountNumber);
            } catch (error) {
              copyWithFallback();
            }
          }
          showToast('Account number copied.');
        } catch (error) {
          showToast('Could not copy the account number. Please copy it manually.');
        }
      };

      // Filtered & Sorted Products
      const storefrontCategories = useMemo(() => (
        window.AjikeCategories.forProducts(products.map(product => product.category))
      ), [products]);
      const filteredProducts = useMemo(() => {
        return window.AjikeSearch.filterAndSort(products, activeCategory, searchQuery, sortBy);
      }, [products, activeCategory, searchQuery, sortBy]);

      useEffect(() => {
        if (activeCategory !== 'All' && !storefrontCategories.includes(activeCategory)) {
          setActiveCategory('All');
        }
      }, [activeCategory, storefrontCategories]);

      useEffect(() => {
        const grid = productGridRef.current;
        if (!grid) return;

        const cards = grid.querySelectorAll('.product-card-reveal');
        if (!('IntersectionObserver' in window)) {
          cards.forEach(card => card.classList.add('is-visible'));
          return;
        }

        const observer = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.1, rootMargin: '0px 0px -32px 0px' });

        cards.forEach(card => observer.observe(card));
        return () => observer.disconnect();
      }, [filteredProducts, currentView]);

      if (isAdminRoute && adminLoading) {
        return (
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAF9] px-4 text-sm font-semibold text-brand-800">
            Verifying administrator session...
          </div>
        );
      }

      if (isAdminRoute && !adminSession) {
        return (
          <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAF9] px-4 text-center">
            <p className="text-sm font-semibold text-slate-700">Administrator access could not be verified.</p>
            <a href="/admin/login" className="text-sm font-bold text-brand-700 hover:text-brand-900">Return to administrator sign in</a>
          </div>
        );
      }

      // --- ONBOARDING SCREENS ---
      if (!isAdminRoute && !onboardingDone) {
        const slides = window.AjikeOnboarding.slides;
        const currentSlide = slides[onboardingStep];

        return (
          <div className="min-h-screen bg-brand-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-brand-100 flex flex-col min-h-[640px]">
              {/* Header with Skip button */}
              <div className="p-6 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <img src="./assets/images/favicon.jpeg" alt="Ajike Adun Food Mart logo" className="w-8 h-8 rounded-full object-cover" />
                  <span className="font-bold text-brand-900 tracking-tight text-lg">Ajike Adun</span>
                </div>
                {onboardingStep < 2 && (
                  <button 
                    onClick={completeOnboarding}
                    className="text-xs font-semibold text-brand-700 hover:text-brand-900 tracking-wider uppercase px-3 py-1.5 rounded-full bg-brand-50"
                  >
                    Skip
                  </button>
                )}
              </div>

              {/* Visual Card */}
              <div className="px-6 relative">
                <div className="h-64 w-full rounded-2xl overflow-hidden relative shadow-inner">
                  <img 
                    src={currentSlide.image} 
                    alt="Nigerian Foodstuff" 
                    className="w-full h-full object-cover transition-all duration-700 scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-950/80 via-transparent to-transparent" />
                  <span className="absolute bottom-4 left-4 bg-white/95 backdrop-blur text-brand-900 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
                    <Icon name="shield-check" className="w-3.5 h-3.5 text-brand-600" />
                    {currentSlide.highlight}
                  </span>
                </div>
              </div>

              {/* Text content */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <span className="inline-block text-xs font-semibold text-brand-600 tracking-wider uppercase mb-2">
                    {currentSlide.badge}
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 leading-tight mb-3">
                    {currentSlide.title}
                  </h2>
                  <p className="text-slate-600 text-sm leading-relaxed">
                    {currentSlide.desc}
                  </p>
                </div>

                {/* Indicators & Actions */}
                <div className="pt-6">
                  {/* Progress dots */}
                  <div className="flex items-center justify-center space-x-2 mb-6">
                    {slides.map((_, idx) => (
                      <span 
                        key={idx}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          idx === onboardingStep ? 'w-8 bg-brand-600' : 'w-2 bg-brand-200'
                        }`}
                      />
                    ))}
                  </div>

                  {onboardingStep < 2 ? (
                    <button
                      onClick={() => setOnboardingStep(prev => window.AjikeOnboarding.nextStep(prev, 3))}
                      className="w-full py-4 bg-brand-700 hover:bg-brand-800 active:scale-[0.99] text-white font-semibold rounded-2xl shadow-lg shadow-brand-700/25 flex items-center justify-center gap-2 transition"
                    >
                      <span>Continue</span>
                      <Icon name="arrow-right" className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={completeOnboarding}
                      className="w-full py-4 bg-brand-700 hover:bg-brand-800 active:scale-[0.99] text-white font-bold rounded-2xl shadow-lg shadow-brand-700/30 flex items-center justify-center gap-2 transition"
                    >
                      <Icon name="shopping-bag" className="w-4 h-4" />
                      <span>Start Shopping</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      }

      // --- MAIN APPLICATION INTERFACE ---
      return (
        <div className="min-h-screen bg-[#F8FAF9]">
          {/* Toast Notification */}
          {toastMessage && (
            <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 text-white text-xs md:text-sm font-medium px-5 py-3 rounded-full shadow-2xl backdrop-blur flex items-center space-x-2 transition-all">
              <span className="w-2 h-2 rounded-full bg-brand-400 animate-ping"></span>
              <span>{toastMessage}</span>
            </div>
          )}

          {/* TOP APP NAVBAR */}
          <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-brand-100 shadow-xs">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
              {/* Brand Logo */}
              <div 
                onClick={() => isAdminRoute ? window.location.assign('/') : setCurrentView(APP_VIEWS.STORE)}
                className="flex items-center space-x-2.5 cursor-pointer select-none"
              >
                <img src="./assets/images/favicon.jpeg" alt="Ajike Adun Food Mart logo" className="w-10 h-10 rounded-2xl object-cover shadow-md shadow-brand-800/20" />
                <div>
                  <h1 className="font-extrabold text-base md:text-lg text-brand-900 leading-none">
                    Ajike Adun
                  </h1>
                  <span className="text-[11px] font-semibold text-brand-600 tracking-wider uppercase">
                    Food Mart
                  </span>
                </div>
              </div>

              {/* Desktop Nav Links */}
              {!isAdminRoute && <div className="hidden md:flex items-center space-x-6 text-sm font-semibold text-slate-600">
                <button 
                  onClick={() => setCurrentView(APP_VIEWS.STORE)}
                  className={`hover:text-brand-700 transition ${currentView === APP_VIEWS.STORE ? 'text-brand-700 font-bold' : ''}`}
                >
                  Marketplace
                </button>
                <button 
                  onClick={() => setCurrentView(APP_VIEWS.WISHLIST)}
                  className={`hover:text-brand-700 transition ${currentView === APP_VIEWS.WISHLIST ? 'text-brand-700 font-bold' : ''}`}
                >
                  Wishlist ({wishlist.length})
                </button>
                <button 
                  onClick={() => setCurrentView(APP_VIEWS.ORDERS)}
                  className={`hover:text-brand-700 transition ${currentView === APP_VIEWS.ORDERS ? 'text-brand-700 font-bold' : ''}`}
                >
                  My Deliveries
                </button>
              </div>}

              {/* Action Icons */}
              <div className="flex items-center space-x-3">
                {!isAdminRoute && <button 
                  onClick={() => setCurrentView(APP_VIEWS.CART)}
                  className="relative p-2.5 rounded-2xl bg-brand-50 hover:bg-brand-100 text-brand-900 transition flex items-center"
                  aria-label="View Cart"
                >
                  <Icon name="shopping-cart" className="w-5 h-5" />
                  {cart.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                      {window.AjikeCart.itemCount(cart)}
                    </span>
                  )}
                </button>}
              </div>
            </div>
          </header>

          {/* MAIN CONTENT ROUTER */}
          <main className="max-w-6xl mx-auto px-4 pt-4">
            {/* VIEW 1: STORE / MARKETPLACE */}
            {currentView === APP_VIEWS.STORE && (
              <>
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
                <div className="order-last min-w-0 lg:order-first">
                {/* Hero Banner */}
                <div className="relative mb-8 overflow-hidden rounded-3xl bg-brand-900 p-4 text-white shadow-xl sm:p-6 md:p-10">
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{ backgroundImage: "url('./assets/images/favicon.jpeg')", backgroundSize: 'cover', backgroundPosition: 'center' }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-brand-900/90 via-brand-800/80 to-brand-700/70" />
                  <div className="relative z-10 max-w-lg">
                    <h2 className="mb-2 text-xl font-extrabold leading-tight tracking-tight sm:text-2xl md:text-4xl">
                      Bringing the Best of Nigerian Foodstuff to Your Doorstep.
                    </h2>
                    <p className="mb-4 text-[11px] leading-relaxed text-brand-100/90 sm:text-xs md:mb-6 md:text-sm">
                      Discover quality local foodstuff, carefully selected and delivered conveniently to your home.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="bg-white/10 backdrop-blur px-3.5 py-1.5 rounded-xl border border-white/20 text-xs flex items-center gap-2">
                        <Icon name="truck" className="w-4 h-4 text-brand-300" />
                        <span>Fast & Reliable Delivery</span>
                      </div>
                      <div className="bg-white/10 backdrop-blur px-3.5 py-1.5 rounded-xl border border-white/20 text-xs flex items-center gap-2">
                        <Icon name="check-circle" className="w-4 h-4 text-brand-300" />
                        <span>100% Quality Guaranteed</span>
                      </div>
                    </div>
                  </div>

                  {/* Decorative Elements */}
                  <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-20 pointer-events-none hidden md:block">
                    <div className="w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent"></div>
                  </div>
                </div>

                {/* Search & Sort Controls */}
                <div className="flex flex-col md:flex-row gap-3 mb-6">
                  {/* Search Bar */}
                  <div className="relative flex-1">
                    <Icon name="search" className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input 
                      type="text" 
                      placeholder="Search egusi, crayfish, honey beans, palm oil..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-transparent transition shadow-xs"
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Filter Dropdown */}
                  <div className="flex items-center gap-2">
                    <select 
                      value={sortBy} 
                      onChange={(e) => setSortBy(e.target.value)}
                      className="w-full md:w-auto px-4 py-3 bg-white border border-slate-200 rounded-2xl text-xs md:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-600 shadow-xs"
                    >
                      <option value="popular">Most Popular</option>
                      <option value="price-low">Price: Low to High</option>
                      <option value="price-high">Price: High to Low</option>
                    </select>
                  </div>
                </div>

                {/* Horizontal Category Pill Selector */}
                <div className="flex items-center space-x-2 overflow-x-auto hide-scrollbar pb-3 mb-6">
                  {['All', ...storefrontCategories].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`whitespace-nowrap px-4 py-2 rounded-xl text-xs font-semibold transition ${
                        activeCategory === cat 
                          ? 'bg-brand-700 text-white shadow-md shadow-brand-700/20' 
                          : 'bg-white text-slate-600 border border-slate-200 hover:border-brand-400'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Section Header */}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeCategory === 'All' ? 'All Market Items' : activeCategory}
                    <span className="text-xs font-normal text-slate-500 ml-2">
                      ({filteredProducts.length} items)
                    </span>
                  </h3>
                </div>

                {/* Products Grid */}
                {filteredProducts.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200">
                    <Icon name="inbox" className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="font-semibold text-slate-700">No foodstuffs match your criteria</p>
                    <p className="text-xs text-slate-400 mt-1">Try searching for generic terms like "oil", "garri", or "rice".</p>
                    <button 
                      onClick={() => { setActiveCategory('All'); setSearchQuery(''); }}
                      className="mt-4 px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div ref={productGridRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                    {filteredProducts.map((product, index) => {
                      const isWishlisted = wishlist.includes(product.id);
                      const variants = window.AjikeProducts.getVariants(product);
                      const soldOut = Number(product.stock) <= 0;
                      const chosenVariant = variants.find(variant =>
                        variant.unit === selectedVariantByProduct[product.id]
                      ) || variants[0];
                      return (
                        <div 
                          key={product.id}
                          className="product-card-reveal group bg-white rounded-2xl border border-slate-200/80 hover:border-brand-300 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col"
                          style={{ '--reveal-delay': `${(index % 5) * 35}ms` }}
                        >
                          {/* Image Container */}
                          <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
                            <img 
                              src={product.image} 
                              alt={product.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                              onClick={() => openProductDetails(product)}
                            />

                            {soldOut && (
                              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/45">
                                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-red-700">
                                  Sold out
                                </span>
                              </div>
                            )}

                            {/* Badges */}
                            {product.featured && (
                              <span className="absolute top-2.5 left-2.5 bg-brand-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Best Pick
                              </span>
                            )}

                            {/* Wishlist Icon */}
                            <button 
                              onClick={() => toggleWishlist(product.id)}
                              className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition ${
                                isWishlisted ? 'bg-red-50 text-red-600' : 'bg-white/80 text-slate-600 hover:text-red-500'
                              }`}
                              aria-label="Wishlist"
                            >
                              <Icon name="heart" className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                            </button>

                          </div>

                          {/* Product Body */}
                          <div className="p-3.5 md:p-4 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h4
                                  onClick={() => openProductDetails(product)}
                                  className="min-w-0 flex-1 font-bold text-slate-900 text-sm md:text-base leading-snug line-clamp-1 cursor-pointer hover:text-brand-700"
                                >
                                  {product.name}
                                </h4>
                                {variants.length > 1 ? (
                                  <select
                                    aria-label={`Choose size for ${product.name}`}
                                    value={chosenVariant.unit}
                                    onChange={(e) => setSelectedVariantByProduct(prev => ({
                                      ...prev,
                                      [product.id]: e.target.value
                                    }))}
                                    className="max-w-[46%] shrink-0 rounded-lg border border-brand-100 bg-brand-50 px-1.5 py-1 text-[10px] font-semibold text-brand-700"
                                  >
                                    {variants.map(variant => (
                                      <option key={variant.unit} value={variant.unit}>
                                        {variant.unit}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="shrink-0 text-[10px] md:text-xs font-semibold text-brand-700">
                                    {chosenVariant?.unit || product.unit}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                                {product.description}
                              </p>
                            </div>

                            <div className="pt-3 mt-2 border-t border-slate-100 flex items-center justify-between">
                              <div>
                                <span className="text-sm md:text-base font-extrabold text-brand-900">
                                  {window.AjikeFormat.naira(chosenVariant?.price ?? product.price)}
                                </span>
                                {soldOut && (
                                  <span className="block text-[10px] font-bold text-red-600">Sold out</span>
                                )}
                              </div>

                              <button 
                                onClick={() => addToCart(product, 1, chosenVariant)}
                                disabled={soldOut}
                                className="p-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 active:scale-95 text-white transition shadow-sm shadow-brand-700/30 flex items-center justify-center disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                                title={soldOut ? 'Sold out' : 'Add to basket'}
                                aria-label={soldOut ? `${product.name} is sold out` : `Add ${product.name} to basket`}
                              >
                                {soldOut ? <span className="text-[10px] font-bold">Sold out</span> : <Icon name="plus" className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                </div>
                {!announcementDismissed && (
                  <PromotionalBanner
                    announcements={publicAnnouncements}
                    index={announcementIndex}
                    onClose={() => setAnnouncementDismissed(true)}
                    onSelect={setAnnouncementIndex}
                  />
                )}
              </div>

              <section aria-labelledby="customer-guidance-heading" className="relative mt-8 overflow-hidden rounded-[2rem] border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-brand-50/70 p-5 shadow-sm sm:p-8">
                <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-brand-100/60 blur-3xl" />
                <div className="relative">
                  <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-lg shadow-brand-700/20">
                        <Icon name="circle-help" className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700">Here to help</p>
                        <h2 id="customer-guidance-heading" className="mt-0.5 text-xl font-extrabold tracking-tight text-brand-900 sm:text-2xl">
                          Customer guidance
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                          Quick answers for a smooth order.
                        </p>
                      </div>
                    </div>
                    <span className="hidden items-center gap-2 self-start rounded-full border border-brand-100 bg-white/80 px-3 py-2 text-xs font-semibold text-brand-800 sm:inline-flex sm:self-auto">
                      <Icon name="heart-handshake" className="h-4 w-4" />
                      We're happy to help
                    </span>
                  </header>

                  <div className="grid gap-3 md:grid-cols-2">
                    <details className="customer-guidance__item rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm transition hover:border-brand-200 hover:bg-white hover:shadow-md sm:p-5">
                      <summary className="flex cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <Icon name="truck" className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Delivery</span>
                          <span className="mt-0.5 block text-sm font-bold leading-snug text-slate-900">How much is delivery?</span>
                        </span>
                        <Icon name="chevron-down" className="customer-guidance__chevron h-4 w-4 shrink-0 text-brand-700" />
                      </summary>
                      <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
                        Within Ibadan, the delivery fee depends on your location and is capped at <strong className="font-bold text-brand-900">{window.AjikeFormat.naira(4000)}</strong>.
                        Contact the store for your exact quote before paying. Delivery fees are collected separately from the product transfer.
                        For locations outside Ibadan, contact us to check availability and pricing.
                      </p>
                    </details>
                    <details className="customer-guidance__item rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm transition hover:border-brand-200 hover:bg-white hover:shadow-md sm:p-5">
                      <summary className="flex cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <Icon name="map-pin" className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Pickup</span>
                          <span className="mt-0.5 block text-sm font-bold leading-snug text-slate-900">When and where can I pick up my order?</span>
                        </span>
                        <Icon name="chevron-down" className="customer-guidance__chevron h-4 w-4 shrink-0 text-brand-700" />
                      </summary>
                      <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
                        Pickup hours are 10:00 a.m. to 5:00 p.m. at {STORE_PICKUP_ADDRESS}
                      </p>
                    </details>
                    <details className="customer-guidance__item rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm transition hover:border-brand-200 hover:bg-white hover:shadow-md sm:p-5">
                      <summary className="flex cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <Icon name="credit-card" className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Payment</span>
                          <span className="mt-0.5 block text-sm font-bold leading-snug text-slate-900">How do I pay for an order?</span>
                        </span>
                        <Icon name="chevron-down" className="customer-guidance__chevron h-4 w-4 shrink-0 text-brand-700" />
                      </summary>
                      <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
                        Checkout shows the product amount to transfer. For delivery orders, confirm your location-based delivery fee with the store first; it is paid separately.
                        Upload a JPEG or PNG receipt after making the product transfer. The store reviews payment before preparing the order.
                      </p>
                    </details>
                    <details className="customer-guidance__item rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm transition hover:border-brand-200 hover:bg-white hover:shadow-md sm:p-5">
                      <summary className="flex cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <Icon name="rotate-ccw" className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Order support</span>
                          <span className="mt-0.5 block text-sm font-bold leading-snug text-slate-900">What if I need to cancel, return an item, or request a refund?</span>
                        </span>
                        <Icon name="chevron-down" className="customer-guidance__chevron h-4 w-4 shrink-0 text-brand-700" />
                      </summary>
                      <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
                        Cancellation, return, and refund terms have not been published yet. Please contact the store before making arrangements.
                      </p>
                    </details>
                  </div>

                  <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-brand-100 bg-white/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <Icon name="message-circle" className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-brand-900">Need more help?</p>
                        <p className="text-xs text-slate-600">Reach the store directly and we’ll assist you.</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 min-[380px]:flex-row">
                      <a
                        href="https://wa.me/2347085712100"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                      >
                        <Icon name="message-circle" className="h-4 w-4" />
                        WhatsApp us
                      </a>
                      <a
                        href="tel:+2347085712100"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-sm font-bold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                      >
                        <Icon name="phone" className="h-4 w-4" />
                        Call us
                      </a>
                    </div>
                  </div>
                </div>
              </section>
              </>
            )}

            {/* VIEW 2: CART / CHECKOUT PREVIEW */}
            {currentView === APP_VIEWS.CART && (
              <div className="max-w-3xl mx-auto py-2">
                <div className="flex items-center space-x-3 mb-6">
                  <button 
                    onClick={() => setCurrentView(APP_VIEWS.STORE)}
                    className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-brand-700"
                  >
                    <Icon name="chevron-left" className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900">Your Shopping Basket</h2>
                  <span className="text-xs text-brand-700 font-semibold bg-brand-100 px-2.5 py-0.5 rounded-full">
                    {window.AjikeCart.itemCount(cart)} items
                  </span>
                </div>

                {cart.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                    <div className="w-16 h-16 bg-brand-50 text-brand-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Icon name="shopping-bag" className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-lg text-slate-800">Your basket is empty</h3>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 mb-6">
                      Looks like you haven't added any fresh foodstuffs yet. Explore our pantry staples!
                    </p>
                    <button 
                      onClick={() => setCurrentView(APP_VIEWS.STORE)}
                      className="px-6 py-3 bg-brand-700 text-white font-semibold rounded-xl text-sm shadow-md"
                    >
                      Browse Foodstuffs
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Items List */}
                    <div className="md:col-span-2 space-y-3">
                      {cart.map(item => (
                        <div 
                          key={window.AjikeCart.keyFor(item)}
                          className="bg-white p-3.5 rounded-2xl border border-slate-200 flex items-center space-x-3.5 shadow-xs"
                        >
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-sm text-slate-900 truncate">{item.name}</h4>
                            <span className="text-[11px] text-slate-400 block">{item.unit}</span>
                            <span className="text-xs font-bold text-brand-800">{window.AjikeFormat.naira(item.price)}</span>
                            {item.quantity > availableStockFor(item.id) && (
                              <span className="mt-1 block text-[10px] font-bold text-red-600">
                                Only {availableStockFor(item.id)} currently available
                              </span>
                            )}
                          </div>

                          {/* Quantity control */}
                          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                            <button 
                              onClick={() => updateCartQuantity(window.AjikeCart.keyFor(item), -1)}
                              className="text-slate-600 hover:text-red-600 font-bold px-1 text-sm"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                            <button 
                              onClick={() => updateCartQuantity(window.AjikeCart.keyFor(item), 1)}
                              disabled={cartQuantityFor(item.id) >= availableStockFor(item.id)}
                              className="text-slate-600 hover:text-brand-700 font-bold px-1 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>

                          <button 
                            onClick={() => removeFromCart(window.AjikeCart.keyFor(item))}
                            className="text-slate-400 hover:text-red-500 p-1"
                          >
                            <Icon name="trash-2" className="w-4 h-4" />
                          </button>
                        </div>
                      ))}

                      {/* Promo Code Box */}
                      <div className="bg-white p-4 rounded-2xl border border-slate-200">
                        <label className="text-xs font-bold text-slate-700 block mb-2">
                          Have a Discount Code?
                        </label>
                        <form onSubmit={handleApplyCoupon} className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="Enter Promo Code"
                            value={checkoutForm.couponCode}
                            onChange={(e) => {
                              setCheckoutForm({...checkoutForm, couponCode: e.target.value});
                              setCouponApplied(false);
                              setCouponError('');
                            }}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs uppercase font-semibold focus:outline-none focus:ring-1 focus:ring-brand-600"
                          />
                          <button 
                            type="submit"
                            className="bg-brand-700 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-brand-800 transition"
                          >
                            Apply
                          </button>
                        </form>
                        {couponError && <p className="text-[11px] text-red-500 mt-1">{couponError}</p>}
                        {appliedDiscount > 0 && (
                          <p className="text-[11px] text-brand-700 font-semibold mt-1">
                            ✓ MAIKE applied: 10% off ({window.AjikeFormat.naira(appliedDiscount)})
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Order Summary & Checkout Trigger */}
                    <div className="bg-white p-5 rounded-3xl border border-slate-200 h-fit space-y-4 shadow-sm">
                      <h4 className="font-extrabold text-slate-900 text-sm">Order Summary</h4>

                      <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
                        <div className="flex justify-between text-slate-600">
                          <span>Subtotal</span>
                          <span className="font-semibold text-slate-800">{window.AjikeFormat.naira(cartSubtotal)}</span>
                        </div>
                        {appliedDiscount > 0 && (
                          <div className="flex justify-between text-brand-700">
                            <span>Promo Discount</span>
                            <span className="font-semibold">-{window.AjikeFormat.naira(appliedDiscount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-base font-extrabold text-brand-900 pt-3 border-t border-slate-100">
                          <span>Total Amount</span>
                          <span>{window.AjikeFormat.naira(cartTotal)}</span>
                        </div>
                      </div>

                      <button 
                        onClick={() => setCurrentView(APP_VIEWS.CHECKOUT)}
                        className="w-full py-3.5 bg-brand-700 hover:bg-brand-800 active:scale-95 text-white font-bold rounded-2xl shadow-lg shadow-brand-700/20 text-xs flex items-center justify-center space-x-2 transition"
                      >
                        <Icon name="lock" className="w-4 h-4" />
                        <span>Proceed to Delivery & Pay</span>
                      </button>

                      <div className="flex items-center justify-center space-x-2 text-[10px] text-slate-400">
                        <Icon name="shield" className="w-3.5 h-3.5 text-brand-600" />
                        <span>Secure bank transfer checkout</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 3: CHECKOUT DETAILS & ADDRESS */}
            {currentView === APP_VIEWS.CHECKOUT && (
              <div className="max-w-2xl mx-auto py-2">
                <div className="flex items-center space-x-3 mb-6">
                  <button 
                    onClick={() => setCurrentView(APP_VIEWS.CART)}
                    className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600"
                  >
                    <Icon name="chevron-left" className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900">Fulfillment & Payment Details</h2>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                  <fieldset>
                    <legend className="mb-2 text-xs font-bold text-slate-700">How would you like to receive your order?</legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        checkoutForm.fulfillmentMethod === 'delivery'
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-slate-200 bg-white hover:border-brand-300'
                      }`}>
                        <input
                          type="radio"
                          name="fulfillmentMethod"
                          value="delivery"
                          checked={checkoutForm.fulfillmentMethod === 'delivery'}
                          onChange={() => setCheckoutForm({
                            ...checkoutForm,
                            fulfillmentMethod: 'delivery',
                            deliveryFeeConfirmed: false
                          })}
                          className="mt-1 accent-brand-700"
                        />
                        <span>
                          <span className="block text-sm font-bold text-slate-900">Deliver to my address</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">Have your order brought to your location.</span>
                        </span>
                      </label>
                      <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        checkoutForm.fulfillmentMethod === 'pickup'
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-slate-200 bg-white hover:border-brand-300'
                      }`}>
                        <input
                          type="radio"
                          name="fulfillmentMethod"
                          value="pickup"
                          checked={checkoutForm.fulfillmentMethod === 'pickup'}
                          onChange={() => setCheckoutForm({
                            ...checkoutForm,
                            fulfillmentMethod: 'pickup',
                            deliveryFeeConfirmed: false
                          })}
                          className="mt-1 accent-brand-700"
                        />
                        <span>
                          <span className="block text-sm font-bold text-slate-900">Pick up from the store</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">{STORE_PICKUP_ADDRESS}</span>
                        </span>
                      </label>
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Adebayo Olumide"
                        value={checkoutForm.fullName}
                        onChange={(e) => setCheckoutForm({...checkoutForm, fullName: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-1 focus:ring-brand-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Phone Number {checkoutForm.fulfillmentMethod === 'delivery' ? '(For Rider)' : ''}
                      </label>
                      <input 
                        type="tel" 
                        placeholder="e.g. 0803 123 4567"
                        value={checkoutForm.phone}
                        onChange={(e) => setCheckoutForm({...checkoutForm, phone: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-1 focus:ring-brand-600"
                      />
                    </div>
                  </div>

                  {checkoutForm.fulfillmentMethod === 'delivery' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Detailed Street Address / Landmark</label>
                        <textarea 
                          rows="3"
                          placeholder="House number, street name, estate gate, prominent landmark..."
                          value={checkoutForm.address}
                          onChange={(e) => setCheckoutForm({
                            ...checkoutForm,
                            address: e.target.value,
                            deliveryFeeConfirmed: false
                          })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-1 focus:ring-brand-600"
                        />
                      </div>
                      <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-xs leading-5 text-brand-900">
                        <p className="font-bold">Confirm your delivery fee before paying</p>
                        <p className="mt-1">
                          Within Ibadan, the fee depends on your location and is capped at {window.AjikeFormat.naira(4000)}.
                          Contact us for your exact quote. Delivery fees are paid separately; the transfer amount below covers products only.
                          For locations outside Ibadan, contact us to check availability and pricing.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-3 font-bold">
                          <a
                            href="https://wa.me/2347085712100?text=Hello%20Ajike%20Adun%2C%20please%20quote%20delivery%20to%20my%20location."
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            Request a WhatsApp quote
                          </a>
                          <a href="tel:+2347085712100" className="underline">Call the store</a>
                        </div>
                        <label className="mt-3 flex items-start gap-2 font-semibold">
                          <input
                            type="checkbox"
                            checked={checkoutForm.deliveryFeeConfirmed}
                            onChange={event => setCheckoutForm({
                              ...checkoutForm,
                              deliveryFeeConfirmed: event.target.checked
                            })}
                            className="mt-1 accent-brand-700"
                          />
                          <span>I have confirmed my exact delivery fee with the store and understand it is paid separately.</span>
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm">
                      <p className="font-bold text-brand-900">Store pickup</p>
                      <p className="mt-1 text-xs leading-5 text-brand-800">{STORE_PICKUP_ADDRESS}</p>
                      <p className="mt-2 text-xs font-semibold text-brand-800">Pickup hours: 10:00 a.m. - 5:00 p.m.</p>
                      <p className="mt-2 text-xs text-slate-600">We’ll notify you when your order is ready to collect.</p>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Name on the account you transferred from
                    </label>
                    <input
                      type="text"
                      maxLength="120"
                      required
                      placeholder="Name shown on the sending bank account"
                      value={checkoutForm.senderAccountName}
                      onChange={event => setCheckoutForm({
                        ...checkoutForm, senderAccountName: event.target.value
                      })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:ring-1 focus:ring-brand-600"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Enter the account holder name used to make this transfer.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-brand-900 block">Product transfer amount</span>
                      <span className="text-xs text-brand-700">
                        {checkoutForm.fulfillmentMethod === 'delivery'
                          ? 'Delivery fee is separate'
                          : 'This amount covers products only'}
                      </span>
                    </div>
                    <span className="text-xl font-extrabold text-brand-900">{window.AjikeFormat.naira(cartTotal)}</span>
                  </div>

                  {checkoutForm.fulfillmentMethod === 'delivery' && !checkoutForm.deliveryFeeConfirmed ? (
                    <p className="rounded-2xl border border-brand-200 bg-brand-50 p-4 text-xs text-brand-900">
                      Confirm your delivery quote above before transferring and uploading your product payment receipt.
                    </p>
                  ) : paymentDetails.bankName && paymentDetails.accountNumber ? (
                    <div className="rounded-2xl border border-brand-100 bg-white p-4 text-sm">
                      <h3 className="font-extrabold text-brand-900">Bank transfer details</h3>
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                        <dt className="text-slate-500">Bank</dt><dd className="font-bold text-slate-800">{paymentDetails.bankName}</dd>
                        <dt className="text-slate-500">Account name</dt><dd className="font-bold text-slate-800">{paymentDetails.accountName}</dd>
                        <dt className="text-slate-500">Account number</dt>
                        <dd className="flex items-center gap-2 font-mono font-bold text-slate-900">
                          <span>{paymentDetails.accountNumber}</span>
                          <button
                            type="button"
                            onClick={copyAccountNumber}
                            className="rounded-lg border border-brand-200 px-2 py-1 font-sans text-[11px] font-bold text-brand-700 hover:bg-brand-50"
                            aria-label="Copy account number"
                          >
                            Copy
                          </button>
                        </dd>
                      </dl>
                      <label className="mt-4 block text-xs font-bold text-slate-700">
                        Upload payment receipt (JPEG or PNG, up to 5 MB)
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={event => setPaymentReceipt(event.target.files && event.target.files[0] || null)}
                          className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-xs"
                        />
                      </label>
                      {paymentReceipt && (
                        <p className="mt-2 truncate text-xs text-brand-700">{paymentReceipt.name}</p>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                      Bank transfer details are not set up yet. Please contact the store before placing an order.
                    </p>
                  )}

                  <button 
                    onClick={submitBankTransferOrder}
                    disabled={isPaying || !paymentReceipt || !paymentDetails.accountNumber ||
                      (checkoutForm.fulfillmentMethod === 'delivery' && !checkoutForm.deliveryFeeConfirmed)}
                    className="w-full py-4 bg-brand-700 hover:bg-brand-800 active:scale-95 text-white font-extrabold rounded-2xl shadow-lg shadow-brand-700/25 flex items-center justify-center space-x-2 transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Icon name="upload" className="w-5 h-5" />
                    <span>{isPaying ? 'Submitting order...' : 'I have paid - submit receipt'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 4: ORDERS & REAL-TIME TRACKING */}
            {currentView === APP_VIEWS.ORDERS && (
              <div className="max-w-3xl mx-auto py-2">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">Your Deliveries</h2>
                    <p className="text-xs text-slate-500">Live order status and dispatch rider tracker</p>
                  </div>
                  <button 
                    onClick={() => setCurrentView(APP_VIEWS.STORE)}
                    className="text-xs font-bold text-brand-700 bg-brand-50 px-3 py-1.5 rounded-xl hover:bg-brand-100"
                  >
                    + New Order
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="bg-white rounded-3xl p-8 text-center border border-slate-200">
                    <p className="text-slate-600 font-medium text-sm">No orders recorded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map(order => (
                      <div key={order.id} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <div>
                            <span className="text-xs font-bold text-brand-900 font-mono">{order.id}</span>
                            <span className="text-[11px] text-slate-400 block">{order.date}</span>
                          </div>
                          <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                            order.status === 'Delivered' 
                              ? 'bg-green-100 text-green-700' 
                              : order.status === 'In Transit' 
                              ? 'bg-amber-100 text-amber-700 animate-pulse-subtle' 
                              : 'bg-blue-100 text-blue-700'
                          }`}>
                            {order.paymentStatus && order.paymentStatus !== 'Confirmed'
                              ? order.paymentStatus
                              : order.fulfillmentMethod === 'pickup'
                                ? order.status === 'In Transit' ? 'Ready for pickup'
                                  : order.status === 'Delivered' ? 'Picked up' : order.status
                              : order.status}
                          </span>
                        </div>

                        {order.paymentStatus && order.paymentStatus !== 'Confirmed' ? (
                          <p className={`rounded-2xl p-3 text-xs ${
                            order.paymentStatus === 'Rejected'
                              ? 'border border-red-100 bg-red-50 text-red-700'
                              : 'border border-amber-100 bg-amber-50 text-amber-800'
                          }`}>
                            {order.paymentStatus === 'Rejected'
                              ? 'The store could not verify this receipt. Please contact the store for help.'
                              : 'Your receipt was submitted and is waiting for administrator confirmation.'}
                          </p>
                        ) : (
                        <>
                        {/* Visual Step Tracker */}
                        <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-semibold py-2">
                          <div className="flex flex-col items-center text-brand-700">
                            <span className="w-5 h-5 rounded-full bg-brand-700 text-white flex items-center justify-center text-[10px] mb-1">✓</span>
                            <span>Confirmed</span>
                          </div>
                          <div className={`flex flex-col items-center ${['Processing', 'In Transit', 'Delivered'].includes(order.status) ? 'text-brand-700' : 'text-slate-300'}`}>
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] mb-1 ${['Processing', 'In Transit', 'Delivered'].includes(order.status) ? 'bg-brand-700 text-white' : 'bg-slate-200'}`}>✓</span>
                            <span>Packed</span>
                          </div>
                          <div className={`flex flex-col items-center ${['In Transit', 'Delivered'].includes(order.status) ? 'text-brand-700' : 'text-slate-300'}`}>
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] mb-1 ${['In Transit', 'Delivered'].includes(order.status) ? 'bg-brand-700 text-white' : 'bg-slate-200'}`}>✓</span>
                            <span>{order.fulfillmentMethod === 'pickup' ? 'Ready for pickup' : 'On the Way'}</span>
                          </div>
                          <div className={`flex flex-col items-center ${order.status === 'Delivered' ? 'text-brand-700' : 'text-slate-300'}`}>
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] mb-1 ${order.status === 'Delivered' ? 'bg-brand-700 text-white' : 'bg-slate-200'}`}>✓</span>
                            <span>{order.fulfillmentMethod === 'pickup' ? 'Picked up' : 'Delivered'}</span>
                          </div>
                        </div>

                        <div className="bg-brand-50/70 p-3 rounded-2xl flex items-center space-x-3 text-xs text-brand-900 border border-brand-100">
                          <Icon
                            name={order.fulfillmentMethod === 'pickup' ? 'map-pin' : 'bike'}
                            className="w-5 h-5 text-brand-700 flex-shrink-0"
                          />
                          <div>
                            <span className="font-bold block">
                              {order.fulfillmentMethod === 'pickup' ? 'Pickup location:' : 'Assigned Rider:'}
                            </span>
                            <span className="text-slate-600">
                              {order.fulfillmentMethod === 'pickup' ? STORE_PICKUP_ADDRESS : order.riderName}
                            </span>
                          </div>
                        </div>
                        </>
                        )}

                        {/* Order Items Listing */}
                        <div className="text-xs space-y-1.5 pt-2">
                          {order.items.map((it, idx) => (
                            <div key={idx} className="flex justify-between text-slate-600">
                              <span>{it.quantity}x {it.name}{it.unit ? ` (${it.unit})` : ''}</span>
                              <span className="font-semibold text-slate-800">{window.AjikeFormat.naira(it.price * it.quantity)}</span>
                            </div>
                          ))}
                          <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-slate-900 text-sm">
                            <span>Order Total</span>
                            <span className="text-brand-900">{window.AjikeFormat.naira(order.total)}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => reorderOrder(order)}
                          disabled={!order.items.length}
                          aria-label={`Reorder items from ${order.id}`}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Icon name="shopping-cart" className="h-4 w-4" />
                          Reorder items
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 5: WISHLIST */}
            {currentView === APP_VIEWS.WISHLIST && (
              <div className="max-w-4xl mx-auto py-2">
                <div className="flex items-center space-x-3 mb-6">
                  <button 
                    onClick={() => setCurrentView(APP_VIEWS.STORE)}
                    className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600"
                  >
                    <Icon name="chevron-left" className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900">Your Saved Foodstuffs</h2>
                </div>

                {wishlist.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                    <Icon name="heart" className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="font-bold text-slate-800">Your wishlist is empty</p>
                    <p className="text-xs text-slate-500 mt-1 mb-4">Tap the heart icon on any foodstuff to save it for later.</p>
                    <button 
                      onClick={() => setCurrentView(APP_VIEWS.STORE)}
                      className="px-5 py-2.5 bg-brand-700 text-white rounded-xl text-xs font-bold"
                    >
                      Start Browsing
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {products.filter(p => wishlist.includes(p.id)).map(product => {
                      const variants = window.AjikeProducts.getVariants(product);
                      const soldOut = Number(product.stock) <= 0;
                      return (
                      <div key={product.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col justify-between">
                        <img src={product.image} alt={product.name} className="w-full h-32 object-cover rounded-xl mb-2" />
                        <div>
                          <h4 className="font-bold text-xs text-slate-800 truncate">{product.name}</h4>
                          <span className="font-extrabold text-sm text-brand-900">
                            {variants.length > 1 ? 'From ' : ''}{window.AjikeFormat.naira(window.AjikeProducts.getStartingPrice(product))}
                          </span>
                        </div>
                        <div className="flex gap-2 mt-3">
                          <button 
                            disabled={soldOut}
                            onClick={() => {
                              if (soldOut) return;
                              if (variants.length > 1) {
                                openProductDetails(product);
                              } else {
                                addToCart(product, 1, variants[0]);
                              }
                            }}
                            className="flex-1 bg-brand-700 text-white py-1.5 rounded-lg text-xs font-bold disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            {soldOut ? 'Sold out' : variants.length > 1 ? 'Choose size' : 'Add to Cart'}
                          </button>
                          <button 
                            onClick={() => toggleWishlist(product.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                          >
                            <Icon name="trash-2" className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 6: ADMIN DASHBOARD */}
            {currentView === APP_VIEWS.ADMIN && adminSession && (
              <div className="max-w-5xl mx-auto py-2">
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200">
                  <div className="flex items-center space-x-3">
                    <button 
                      onClick={() => window.location.assign('/')}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600"
                    >
                      <Icon name="chevron-left" className="w-5 h-5" />
                    </button>
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900">Admin Mart Dashboard</h2>
                      <p className="text-xs text-slate-500">Live store inventory, sales ledger & order status controls</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="hidden rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800 sm:inline">
                      {adminSession.email}
                    </span>
                    <button onClick={logoutAdmin} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                      Log out
                    </button>
                  </div>
                </div>

                {legacyDataAvailable && (
                  <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-5 text-brand-900">
                      This browser has products or orders saved by the previous version. Importing replaces matching product records and adds saved orders to the secure store database.
                    </p>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={importLegacyData}
                        disabled={isImportingLegacy}
                        className="rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                      >
                        {isImportingLegacy ? 'Importing...' : 'Import saved data'}
                      </button>
                      <button
                        onClick={() => setLegacyDataAvailable(false)}
                        className="rounded-xl border border-brand-200 bg-white px-3 py-2 text-xs font-bold text-brand-800"
                      >
                        Later
                      </button>
                    </div>
                  </div>
                )}

                {/* Metrics Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-semibold text-slate-400 block">Total Revenue</span>
                    <span className="text-lg md:text-xl font-extrabold text-brand-900">
                      {window.AjikeFormat.naira(window.AjikeAdminDashboard.summarize(products, adminOrders).revenue)}
                    </span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-semibold text-slate-400 block">Total Orders</span>
                    <span className="text-lg md:text-xl font-extrabold text-slate-800">{adminOrders.length}</span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-semibold text-slate-400 block">Active Products</span>
                    <span className="text-lg md:text-xl font-extrabold text-slate-800">{products.length} items</span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-semibold text-slate-400 block">Stock Watch</span>
                    <span className="text-lg md:text-xl font-extrabold text-amber-600">
                      {window.AjikeAdminDashboard.summarize(products, adminOrders).lowStockCount} Low
                    </span>
                  </div>
                </div>

                {/* Admin Tabs */}
                <div className="mb-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-200 text-sm font-bold">
                  <button 
                    onClick={() => setAdminTab('products')}
                    className={`pb-3 ${adminTab === 'products' ? 'text-brand-700 border-b-2 border-brand-700' : 'text-slate-400'}`}
                  >
                    Inventory & Pricing ({products.length})
                  </button>
                  <button 
                    onClick={() => setAdminTab('orders')}
                    className={`pb-3 ${adminTab === 'orders' ? 'text-brand-700 border-b-2 border-brand-700' : 'text-slate-400'}`}
                  >
                    Customer Orders ({adminOrders.length})
                  </button>
                  <button
                    onClick={() => setAdminTab('announcements')}
                    className={`pb-3 ${adminTab === 'announcements' ? 'text-brand-700 border-b-2 border-brand-700' : 'text-slate-400'}`}
                  >
                    Promotions ({adminAnnouncements.length})
                  </button>
                  <button
                    onClick={() => setAdminTab('payments')}
                    className={`pb-3 ${adminTab === 'payments' ? 'text-brand-700 border-b-2 border-brand-700' : 'text-slate-400'}`}
                  >
                    Bank Transfer
                  </button>
                </div>

                {/* Tab: Products List & Quick Add */}
                {adminTab === 'products' && (
                  <div className="space-y-6">
                    {/* Add Product Form */}
                    <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs">
                      <h3 className="font-extrabold text-sm text-slate-900 mb-3">
                        {editingProductId ? 'Edit Foodstuff' : 'Add New Foodstuff to Mart'}
                      </h3>
                      {productFormError && (
                        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-800">
                          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 font-extrabold text-red-700">!</span>
                          <span>{productFormError}</span>
                        </div>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <input 
                          type="text" 
                          placeholder="Item Name (e.g. Oloyin Beans 10kg)"
                          value={newProduct.name}
                          onChange={(e) => {
                            setProductFormError('');
                            setNewProduct({...newProduct, name: e.target.value});
                          }}
                          className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl"
                        />
                        <select 
                          value={newProduct.category}
                          onChange={(e) => setNewProduct({...newProduct, category: e.target.value})}
                          className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-medium"
                        >
                          {editingProductId && !window.AjikeCategories.list.includes(newProduct.category) && (
                            <option value={newProduct.category}>{newProduct.category}</option>
                          )}
                          {window.AjikeCategories.list.filter(c => c !== 'All').map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <input 
                          type="number" 
                          min="0"
                          placeholder="Stock Quantity"
                          value={newProduct.stock}
                          onChange={(e) => setNewProduct({...newProduct, stock: e.target.value})}
                          className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl"
                        />
                        <textarea
                          placeholder="Foodstuff description"
                          value={newProduct.description}
                          onChange={(e) => {
                            setProductFormError('');
                            setNewProduct({...newProduct, description: e.target.value});
                          }}
                          className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl md:col-span-2"
                          rows="3"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          aria-label="Upload foodstuff picture"
                          onChange={async (e) => {
                            const input = e.currentTarget;
                            const file = input.files?.[0];
                            if (!file) return;
                            if (!file.type.startsWith('image/')) {
                              alert('Please choose an image file.');
                              input.value = '';
                              return;
                            }
                            if (file.size > 10 * 1024 * 1024) {
                              alert('Please choose an image smaller than 10 MB.');
                              input.value = '';
                              return;
                            }
                            try {
                              const image = await window.AjikeProducts.prepareImage(file);
                              setNewProduct(prev => ({...prev, image}));
                            } catch (error) {
                              alert('Could not process this image. Please choose another image file.');
                            } finally {
                              input.value = '';
                            }
                          }}
                          className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl"
                        />
                      </div>
                      <div className="mt-4 rounded-2xl border border-slate-200 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">Available sizes and prices</h4>
                            <p className="mt-1 text-[11px] text-slate-500">Add each size customers can choose when ordering.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setProductFormError('');
                              setNewProduct(prev => ({
                                ...prev,
                                variants: [...prev.variants, { unit: '', price: '' }]
                              }));
                            }}
                            className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-bold text-brand-700 hover:bg-brand-100"
                          >
                            + Add size
                          </button>
                        </div>
                        <div className="space-y-2">
                          {newProduct.variants.map((variant, index) => (
                            <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                              <input
                                type="text"
                                placeholder="Size (e.g. 1 kg, 5 kg)"
                                aria-label={`Size option ${index + 1}`}
                                value={variant.unit}
                                onChange={(e) => {
                                  setProductFormError('');
                                  setNewProduct(prev => ({
                                    ...prev,
                                    variants: prev.variants.map((item, itemIndex) =>
                                      itemIndex === index ? { ...item, unit: e.target.value } : item
                                    )
                                  }));
                                }}
                                className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                              />
                              <input
                                type="number"
                                min="1"
                                step="1"
                                placeholder="Price in Naira (₦)"
                                aria-label={`Price for size ${index + 1}`}
                                value={variant.price}
                                onChange={(e) => {
                                  setProductFormError('');
                                  setNewProduct(prev => ({
                                    ...prev,
                                    variants: prev.variants.map((item, itemIndex) =>
                                      itemIndex === index ? { ...item, price: e.target.value } : item
                                    )
                                  }));
                                }}
                                className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                              />
                              <button
                                type="button"
                                aria-label={`Remove size option ${index + 1}`}
                                disabled={newProduct.variants.length === 1}
                                onClick={() => {
                                  setProductFormError('');
                                  setNewProduct(prev => ({
                                    ...prev,
                                    variants: prev.variants.filter((_, itemIndex) => itemIndex !== index)
                                  }));
                                }}
                                className="rounded-xl px-2 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Icon name="trash-2" className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                      {newProduct.image && (
                        <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
                          <img src={newProduct.image} alt="Selected foodstuff preview" className="w-12 h-12 rounded-lg object-cover" />
                          <span>Picture ready to publish</span>
                        </div>
                      )}
                      <button 
                        onClick={saveProduct}
                        className="mt-3 px-5 py-2.5 bg-brand-700 hover:bg-brand-800 text-white rounded-xl text-xs font-bold transition"
                      >
                        {editingProductId ? 'Save Changes' : 'Publish Foodstuff'}
                      </button>
                      {editingProductId && (
                        <button
                          onClick={() => {
                            setProductFormError('');
                            setEditingProductId(null);
                            setNewProduct(createEmptyProductForm());
                          }}
                          className="mt-3 ml-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    {/* Product Management Table */}
                    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                            <tr>
                              <th className="p-3.5">Product</th>
                              <th className="p-3.5">Category</th>
                              <th className="p-3.5">Price</th>
                              <th className="p-3.5">Stock</th>
                              <th className="p-3.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {products.map(p => (
                              <tr key={p.id} className="hover:bg-slate-50/50">
                                <td className="p-3.5 flex items-center space-x-2.5 font-bold text-slate-800">
                                  <img src={p.image} className="w-8 h-8 rounded-lg object-cover" />
                                  <span>{p.name}</span>
                                </td>
                                <td className="p-3.5 text-slate-600">{p.category}</td>
                                <td className="p-3.5 font-bold text-brand-900">
                                  {window.AjikeProducts.getVariants(p).length > 1 ? 'From ' : ''}
                                  {window.AjikeFormat.naira(window.AjikeProducts.getStartingPrice(p))}
                                  <span className="ml-1 block font-normal text-slate-400">
                                    {window.AjikeProducts.getVariants(p).length} size{window.AjikeProducts.getVariants(p).length === 1 ? '' : 's'}
                                  </span>
                                </td>
                                <td className="p-3.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    p.stock <= 0
                                      ? 'bg-red-100 text-red-700'
                                      : p.stock < 15 ? 'bg-amber-100 text-amber-700' : 'bg-brand-100 text-brand-800'
                                  }`}>
                                    {p.stock <= 0 ? 'Sold out' : `${p.stock} in stock`}
                                  </span>
                                </td>
                                <td className="p-3.5 text-right">
                                  <button
                                    onClick={() => {
                                      setProductFormError('');
                                      setEditingProductId(p.id);
                                      setNewProduct({
                                        name: p.name,
                                        category: p.category,
                                        variants: window.AjikeProducts.getVariants(p).map(variant => ({
                                          unit: variant.unit,
                                          price: String(variant.price)
                                        })),
                                        stock: String(p.stock ?? ''),
                                        description: p.description ?? '',
                                        image: p.image ?? '',
                                        origin: p.origin ?? ''
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 text-brand-700 hover:text-brand-900 p-1 mr-2"
                                    title="Edit product"
                                    aria-label={`Edit ${p.name}`}
                                  >
                                    <Icon name="pencil" className="w-4 h-4" />
                                    <span>Edit</span>
                                  </button>
                                  <button 
                                    onClick={async () => {
                                      try {
                                        await window.AjikeAuthentication.requestAdmin(
                                          `/products/${encodeURIComponent(p.id)}`,
                                          adminCsrfToken,
                                          { method: 'DELETE' }
                                        );
                                        setProducts(current => current.filter(item => item.id !== p.id));
                                        showToast('Item deleted from catalog');
                                      } catch (error) {
                                        showToast(error.message);
                                      }
                                    }}
                                    className="text-red-500 hover:text-red-700 p-1"
                                    title="Delete product"
                                    aria-label={`Delete ${p.name}`}
                                  >
                                    <Icon name="trash-2" className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {adminTab === 'announcements' && (
                  <div className="space-y-5">
                    <form
                      onSubmit={event => {
                        event.preventDefault();
                        saveAnnouncement();
                      }}
                      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {editingAnnouncementId ? 'Edit promotion' : 'Add promotion'}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Active announcements rotate on the storefront. Feature one to show it first.
                        </p>
                      </div>
                      <div className="grid gap-3 text-xs md:grid-cols-2">
                        <label className="space-y-1 font-semibold text-slate-600">
                          Heading
                          <input
                            required
                            maxLength="100"
                            value={announcementForm.heading}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current, heading: event.target.value
                            }))}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            placeholder="Weekend pantry savings"
                          />
                        </label>
                        <label className="space-y-1 font-semibold text-slate-600">
                          Button text
                          <input
                            required
                            maxLength="40"
                            value={announcementForm.buttonText}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current, buttonText: event.target.value
                            }))}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            placeholder="Shop the offer"
                          />
                        </label>
                        <label className="space-y-1 font-semibold text-slate-600 md:col-span-2">
                          Short description
                          <textarea
                            required
                            maxLength="500"
                            rows="2"
                            value={announcementForm.description}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current, description: event.target.value
                            }))}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            placeholder="Tell customers about this promotion."
                          />
                        </label>
                        <label className="space-y-1 font-semibold text-slate-600">
                          Destination link
                          <input
                            required
                            maxLength="2048"
                            value={announcementForm.destination}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current, destination: event.target.value
                            }))}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            placeholder="/ or https://example.com/offer"
                          />
                        </label>
                        <label className="space-y-1 font-semibold text-slate-600">
                          Promotional image
                          <input
                            type="file"
                            accept="image/*"
                            required={!announcementForm.image}
                            aria-label="Upload promotional image"
                            onChange={async event => {
                              const input = event.currentTarget;
                              const file = input.files?.[0];
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                showToast('Choose an image file.');
                                input.value = '';
                                return;
                              }
                              if (file.size > 10 * 1024 * 1024) {
                                showToast('Choose an image smaller than 10 MB.');
                                input.value = '';
                                return;
                              }
                              try {
                                const image = await window.AjikeProducts.prepareImage(file);
                                setAnnouncementForm(current => ({ ...current, image }));
                              } catch (error) {
                                showToast(error.message || 'The promotional image could not be processed.');
                              } finally {
                                input.value = '';
                              }
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                          />
                        </label>
                      </div>
                      {announcementForm.image && (
                        <div className="flex items-center gap-3 text-xs text-slate-600">
                          <img
                            src={announcementForm.image}
                            alt="Promotional image preview"
                            className="h-14 w-20 rounded-xl object-cover"
                          />
                          <span>Image ready to publish</span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={announcementForm.active}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current,
                              active: event.target.checked,
                              featured: event.target.checked ? current.featured : false
                            }))}
                            className="accent-brand-700"
                          />
                          Active on storefront
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={announcementForm.featured}
                            disabled={!announcementForm.active}
                            onChange={event => setAnnouncementForm(current => ({
                              ...current, featured: event.target.checked
                            }))}
                            className="accent-brand-700"
                          />
                          Show this first
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          className="rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800"
                        >
                          {editingAnnouncementId ? 'Save changes' : 'Add announcement'}
                        </button>
                        {editingAnnouncementId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAnnouncementId(null);
                              setAnnouncementForm(createEmptyAnnouncementForm());
                            }}
                            className="rounded-xl bg-slate-100 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    {adminAnnouncements.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                        No announcements yet. Add one above to display a promotion on the storefront.
                      </div>
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2">
                        {adminAnnouncements.map(announcement => (
                          <article key={announcement.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                            <img
                              src={announcement.image}
                              alt=""
                              className="h-24 w-24 shrink-0 rounded-xl object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap gap-1.5">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  announcement.active ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {announcement.active ? 'Active' : 'Inactive'}
                                </span>
                                {announcement.featured && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    Featured first
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1 truncate text-sm font-bold text-slate-900">{announcement.heading}</h4>
                              <p className="line-clamp-2 text-[11px] text-slate-500">{announcement.description}</p>
                              <div className="mt-2 flex gap-3 text-xs font-bold">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAnnouncementId(announcement.id);
                                    setAnnouncementForm({
                                      heading: announcement.heading,
                                      description: announcement.description,
                                      image: announcement.image,
                                      buttonText: announcement.buttonText,
                                      destination: announcement.destination,
                                      active: announcement.active,
                                      featured: announcement.featured
                                    });
                                  }}
                                  className="text-brand-700 hover:text-brand-900"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm(`Delete "${announcement.heading}"?`)) return;
                                    try {
                                      await window.AjikeAuthentication.requestAdmin(
                                        `/announcements/${encodeURIComponent(announcement.id)}`,
                                        adminCsrfToken,
                                        { method: 'DELETE' }
                                      );
                                      setAdminAnnouncements(current =>
                                        current.filter(item => item.id !== announcement.id)
                                      );
                                      if (editingAnnouncementId === announcement.id) {
                                        setEditingAnnouncementId(null);
                                        setAnnouncementForm(createEmptyAnnouncementForm());
                                      }
                                      showToast('Announcement deleted.');
                                    } catch (error) {
                                      showToast(error.message);
                                    }
                                  }}
                                  className="text-red-600 hover:text-red-800"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {adminTab === 'payments' && (
                  <form onSubmit={savePaymentDetails} className="max-w-2xl space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Customer bank transfer account</h3>
                      <p className="mt-1 text-xs text-slate-500">These details appear at checkout. Confirm they are correct before saving.</p>
                    </div>
                    <div className="grid gap-3 text-xs md:grid-cols-2">
                      <label className="space-y-1 font-semibold text-slate-600">
                        Bank name
                        <input
                          required
                          maxLength="100"
                          value={adminPaymentDetails.bankName}
                          onChange={event => setAdminPaymentDetails(current => ({
                            ...current, bankName: event.target.value
                          }))}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                        />
                      </label>
                      <label className="space-y-1 font-semibold text-slate-600">
                        Account name
                        <input
                          required
                          maxLength="120"
                          value={adminPaymentDetails.accountName}
                          onChange={event => setAdminPaymentDetails(current => ({
                            ...current, accountName: event.target.value
                          }))}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                        />
                      </label>
                      <label className="space-y-1 font-semibold text-slate-600 md:col-span-2">
                        Account number
                        <input
                          required
                          inputMode="numeric"
                          pattern="[0-9]{6,20}"
                          maxLength="20"
                          value={adminPaymentDetails.accountNumber}
                          onChange={event => setAdminPaymentDetails(current => ({
                            ...current, accountNumber: event.target.value
                          }))}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                        />
                      </label>
                    </div>
                    <button type="submit" className="rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800">
                      Save bank details
                    </button>
                  </form>
                )}

                {/* Tab: Orders Management */}
                {adminTab === 'orders' && (
                  <div className="space-y-4">
                    {adminOrders.map(order => (
                      <div key={order.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-mono font-bold text-sm text-brand-900">{order.id}</span>
                            <span className="text-xs text-slate-400">({order.customer})</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {order.phone} • {order.fulfillmentMethod === 'pickup' ? 'Store pickup' : order.address}
                          </p>
                          {order.fulfillmentMethod === 'pickup' && (
                            <p className="text-xs text-slate-600 mt-1">
                              <span className="font-bold text-slate-700">Pickup at: </span>
                              {STORE_PICKUP_ADDRESS}
                            </p>
                          )}
                          <div className="mt-2 rounded-xl bg-slate-50 p-3">
                            <p className="mb-1.5 text-xs font-bold text-slate-700">Items ordered</p>
                            <ul className="space-y-1">
                              {order.items.map((item, index) => (
                                <li key={`${item.productId || item.id}-${index}`} className="flex justify-between gap-4 text-xs text-slate-600">
                                  <span>
                                    {item.quantity}x {item.name}{item.unit ? ` (${item.unit})` : ''}
                                  </span>
                                  <span className="shrink-0 font-semibold text-slate-800">
                                    {window.AjikeFormat.naira(item.price * item.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            <span className="font-bold text-slate-700">Transferred from: </span>
                            {order.senderAccountName || 'Not saved for this order'}
                          </p>
                          <span className="text-xs font-bold text-slate-800 mt-1 block">
                            Total: {window.AjikeFormat.naira(order.total)}
                          </span>
                          {order.paymentStatus && (
                            <div className="mt-2 text-xs">
                              <span className="font-bold text-slate-700">Payment: </span>
                              <span className={
                                order.paymentStatus === 'Confirmed' ? 'text-green-700' :
                                  order.paymentStatus === 'Rejected' ? 'text-red-700' : 'text-amber-700'
                              }>{order.paymentStatus}</span>
                              {order.receiptFile && (
                                <a
                                  href={`/api/admin/orders/${encodeURIComponent(order.id)}/receipt`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-3 font-bold text-brand-700 underline"
                                >
                                  View receipt
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Status Updater */}
                        {order.paymentStatus === 'Pending review' ? (
                          <div className="flex flex-wrap gap-2">
                            {['Confirmed', 'Rejected'].map(paymentStatus => (
                              <button
                                key={paymentStatus}
                                type="button"
                                onClick={async () => {
                                  try {
                                    const updated = await window.AjikeAuthentication.requestAdmin(
                                      `/orders/${encodeURIComponent(order.id)}/payment`,
                                      adminCsrfToken,
                                      { method: 'PATCH', body: { paymentStatus } }
                                    );
                                    setAdminOrders(current => current.map(item =>
                                      item.id === order.id ? updated : item
                                    ));
                                    if (paymentStatus === 'Confirmed') {
                                      try {
                                        const currentProducts = await window.AjikeAuthentication.requestAdmin(
                                          '/products',
                                          adminCsrfToken
                                        );
                                        setProducts(currentProducts);
                                      } catch (error) {
                                        showToast(`Payment confirmed, but inventory refresh failed: ${error.message}`);
                                        return;
                                      }
                                    }
                                    showToast(`Payment ${paymentStatus.toLowerCase()}.`);
                                  } catch (error) {
                                    showToast(error.message);
                                  }
                                }}
                                className={`rounded-xl px-3 py-2 text-xs font-bold text-white ${
                                  paymentStatus === 'Confirmed' ? 'bg-brand-700 hover:bg-brand-800' : 'bg-red-600 hover:bg-red-700'
                                }`}
                              >
                                {paymentStatus === 'Confirmed' ? 'Confirm payment' : 'Reject receipt'}
                              </button>
                            ))}
                          </div>
                        ) : order.paymentStatus === 'Confirmed' || !order.paymentStatus ? (
                        <div className="flex items-center space-x-2">
                          <label className="text-xs font-semibold text-slate-500">Status:</label>
                          <select 
                            value={order.status}
                            onChange={async (e) => {
                              const newStatus = e.target.value;
                              try {
                                const updated = await window.AjikeAuthentication.requestAdmin(
                                  `/orders/${encodeURIComponent(order.id)}`,
                                  adminCsrfToken,
                                  { method: 'PATCH', body: { status: newStatus } }
                                );
                                setAdminOrders(current => current.map(item =>
                                  item.id === order.id ? updated : item
                                ));
                                showToast(`Order status set to ${newStatus}`);
                              } catch (error) {
                                showToast(error.message);
                              }
                            }}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800"
                          >
                            <option value="Processing">Processing</option>
                            <option value="In Transit">
                              {order.fulfillmentMethod === 'pickup' ? 'Ready for pickup' : 'In Transit'}
                            </option>
                            <option value="Delivered">
                              {order.fulfillmentMethod === 'pickup' ? 'Picked up' : 'Delivered'}
                            </option>
                          </select>
                        </div>
                        ) : (
                          <span className="rounded-full bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                            Waiting for customer follow-up
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>

          {!isAdminRoute && (
            <footer className="site-footer mt-12 overflow-hidden bg-gradient-to-br from-brand-dark via-brand-900 to-brand-800 text-white">
              <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:pt-14 md:pb-6">
                <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-4">
                  <section>
                    <button
                      type="button"
                      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="mb-4 inline-flex items-center gap-3 text-left"
                    >
                      <img
                        src="./assets/images/favicon.jpeg"
                        alt=""
                        className="h-11 w-11 rounded-2xl object-cover"
                      />
                      <span>
                        <span className="block text-base font-extrabold">Ajike Adun</span>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-brand-200">Food Mart</span>
                      </span>
                    </button>
                    <p className="max-w-xs text-sm leading-6 text-brand-100/75">
                      Your neighborhood stop for the foodstuffs you love. We look forward to serving you.
                    </p>
                    <a
                      href="https://www.tiktok.com/@ajikeadunfoodmart5?_r=1&_t=ZS-9BQkBZn7C2m"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-brand-100 transition hover:border-white/40 hover:bg-white/10"
                    >
                      <Icon name="music-2" className="h-4 w-4" />
                      Follow us on TikTok
                    </a>
                  </section>

                  <section>
                    <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-white">Explore</h2>
                    <div className="space-y-3 text-sm text-brand-100/80">
                      <button
                        onClick={() => setCurrentView(APP_VIEWS.STORE)}
                        className="flex items-center gap-2 transition hover:text-white"
                      >
                        <Icon name="store" className="h-4 w-4" /> Shop the marketplace
                      </button>
                      <button
                        onClick={() => setCurrentView(APP_VIEWS.WISHLIST)}
                        className="flex items-center gap-2 transition hover:text-white"
                      >
                        <Icon name="heart" className="h-4 w-4" /> Your wishlist
                      </button>
                      <button
                        onClick={() => setCurrentView(APP_VIEWS.ORDERS)}
                        className="flex items-center gap-2 transition hover:text-white"
                      >
                        <Icon name="package-check" className="h-4 w-4" /> Track your orders
                      </button>
                    </div>
                  </section>

                  <section>
                    <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-white">Visit us</h2>
                    <div className="flex items-start gap-3 text-sm leading-6 text-brand-100/80">
                      <Icon name="map-pin" className="mt-1 h-5 w-5 shrink-0 text-brand-200" />
                      <p>No 12 Anuoluwapo shopping complex, Kasunmu junction, Akala express, Ibadan.</p>
                    </div>
                    <a
                      href="https://www.google.com/maps/search/?api=1&query=No%2012%20Anuoluwapo%20shopping%20complex%2C%20Kasunmu%20junction%2C%20Akala%20express%2C%20Ibadan"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-brand-200 transition hover:text-white"
                    >
                      Get directions <Icon name="arrow-up-right" className="h-4 w-4" />
                    </a>
                  </section>

                  <section>
                    <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-white">Get in touch</h2>
                    <div className="space-y-3 text-sm">
                      <a href="https://wa.me/2347085712100" className="flex items-center gap-3 text-brand-100/80 transition hover:text-white">
                        <Icon name="message-circle" className="h-5 w-5 text-brand-200" />
                        <span>Text us: +234 708 571 2100</span>
                      </a>
                      <a href="tel:+2347085712100" className="flex items-center gap-3 text-brand-100/80 transition hover:text-white">
                        <Icon name="phone" className="h-5 w-5 text-brand-200" />
                        <span>Call: +234 708 571 2100</span>
                      </a>
                    </div>
                  </section>
                </div>

                <div className="mt-10 flex flex-col gap-3 border-t border-white/15 pt-5 text-xs text-brand-100/65 sm:flex-row sm:items-center sm:justify-between">
                  <p>Copyright 2026. Developed by <span className="font-bold text-white">Dev.Maike</span></p>
                </div>
              </div>
            </footer>
          )}

          {/* PRODUCT DETAIL MODAL */}
          {selectedProduct && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
                <div className="relative aspect-video w-full bg-slate-100">
                  <img 
                    src={selectedProduct.image} 
                    alt={selectedProduct.name} 
                    className="w-full h-full object-cover"
                  />
                  <button 
                    onClick={() => {
                      setSelectedProduct(null);
                      setSelectedVariant(null);
                    }}
                    className="absolute top-4 right-4 bg-black/50 text-white p-2 rounded-full hover:bg-black/70 transition"
                  >
                    <Icon name="x" className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-brand-600 uppercase tracking-wider">
                        {selectedProduct.category}
                      </span>
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1">{selectedProduct.name}</h3>
                    {window.AjikeProducts.getVariants(selectedProduct).length > 1 && (
                      <label className="mt-3 block text-xs font-semibold text-slate-600">
                        Choose size
                        <select
                          aria-label={`Choose size for ${selectedProduct.name}`}
                          value={selectedVariant?.unit || ''}
                          onChange={(e) => setSelectedVariant(
                            window.AjikeProducts.getVariants(selectedProduct)
                              .find(variant => variant.unit === e.target.value)
                          )}
                          className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                        >
                          {window.AjikeProducts.getVariants(selectedProduct).map(variant => (
                            <option key={variant.unit} value={variant.unit}>
                              {variant.unit} — {window.AjikeFormat.naira(variant.price)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-lg font-extrabold text-brand-900">
                        {window.AjikeFormat.naira(selectedVariant?.price ?? selectedProduct.price)}
                      </span>
                      <span className="text-xs bg-brand-100 text-brand-800 font-bold px-2 py-0.5 rounded-md">
                        {selectedVariant?.unit ?? selectedProduct.unit}
                      </span>
                    </div>
                    {Number(selectedProduct.stock) <= 0 && (
                      <p className="mt-2 text-xs font-bold text-red-600">Sold out</p>
                    )}
                  </div>

                  <p className="text-xs md:text-sm text-slate-600 leading-relaxed border-t border-b border-slate-100 py-3">
                    {selectedProduct.description}
                  </p>

                  <div className="flex items-center space-x-3">
                    <button 
                      onClick={() => {
                        addToCart(selectedProduct, 1, selectedVariant);
                        setSelectedProduct(null);
                        setSelectedVariant(null);
                      }}
                      disabled={Number(selectedProduct.stock) <= 0}
                      className="flex-1 py-3.5 bg-brand-700 hover:bg-brand-800 text-white rounded-2xl font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-brand-700/25 transition disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                    >
                      {Number(selectedProduct.stock) <= 0
                        ? <span>Sold out</span>
                        : <>
                            <Icon name="shopping-cart" className="w-4 h-4" />
                            <span>Add to Basket</span>
                          </>}
                    </button>
                    <button 
                      onClick={() => toggleWishlist(selectedProduct.id)}
                      className="p-3.5 border border-slate-200 rounded-2xl text-slate-600 hover:text-red-500"
                    >
                      <Icon name="heart" className={`w-5 h-5 ${wishlist.includes(selectedProduct.id) ? 'text-red-500 fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ORDER SUCCESS MODAL */}
          {orderSuccessModal && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-md rounded-3xl p-6 text-center space-y-4 shadow-2xl border border-brand-100">
                <div className="w-16 h-16 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center mx-auto">
                  <Icon name="check" className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900">Order Submitted</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Your receipt is waiting for the store to confirm payment. We will prepare your order after confirmation.
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl text-left text-xs space-y-1.5 border border-slate-100">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>Order Ref:</span>
                    <span className="font-mono text-brand-900">{orderSuccessModal.id}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{orderSuccessModal.fulfillmentMethod === 'pickup' ? 'Pickup at:' : 'Deliver To:'}</span>
                    <span className="max-w-[200px] text-right">
                      {orderSuccessModal.fulfillmentMethod === 'pickup'
                        ? STORE_PICKUP_ADDRESS
                        : orderSuccessModal.address}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Order Total:</span>
                    <span>{window.AjikeFormat.naira(orderSuccessModal.total)}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setOrderSuccessModal(null);
                      setCurrentView(APP_VIEWS.ORDERS);
                    }}
                    className="flex-1 py-3 bg-brand-700 text-white rounded-xl text-xs font-bold"
                  >
                    Track Dispatch
                  </button>
                  <button 
                    onClick={() => {
                      setOrderSuccessModal(null);
                      setCurrentView(APP_VIEWS.STORE);
                    }}
                    className="px-4 py-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                  >
                    Back to Store
                  </button>
                </div>
              </div>
            </div>
          )}

          {!isAdminRoute && <>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="back-to-top fixed right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-white shadow-xl transition hover:bg-brand-800 hover:scale-105"
            aria-label="Back to top"
            title="Back to top"
          >
            <Icon name="arrow-up" className="w-5 h-5" />
          </button>

          {/* FLOATING WHATSAPP BUTTON */}
          <a 
            href="https://wa.me/2347085712100?text=Hello%20Ajike%20Adun%20Food%20Mart,%20I%20would%20like%20to%20order%20foodstuffs."
            target="_blank"
            rel="noopener noreferrer"
            className="floating-whatsapp fixed right-5 z-40 flex items-center justify-center rounded-full bg-[#25D366] p-3.5 text-white shadow-2xl transition-all hover:scale-105 active:scale-95"
            title="Chat with us on WhatsApp"
            aria-label="WhatsApp Support"
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
              <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3 20l1.2-4.9a8.2 8.2 0 1 1 16-3.4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M8.2 7.8c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .6.6 1 1.4 1.8 2.5 2.4.2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .4-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-1-.1-2.3-.7-3.6-1.8-1.1-.9-2-2.1-2.4-3.2-.4-1.1-.2-2.1.4-3Z" fill="currentColor" />
            </svg>
          </a>

          {/* MOBILE FLOATING PILL NAVIGATION */}
          <nav className="floating-bottom-nav fixed left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-1 rounded-full border border-white/80 bg-white/90 px-2 py-2 shadow-[0_12px_36px_rgba(15,23,42,0.18)] backdrop-blur-xl md:hidden">
            <button 
              onClick={() => setCurrentView(APP_VIEWS.STORE)}
              aria-current={currentView === APP_VIEWS.STORE ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center space-y-1 rounded-full px-1 py-2 text-[10px] font-semibold transition-colors ${
                currentView === APP_VIEWS.STORE ? 'bg-brand-50 text-brand-700 font-bold' : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Icon name="home" className="w-5 h-5" />
              <span>Store</span>
            </button>

            <button 
              onClick={() => setCurrentView(APP_VIEWS.WISHLIST)}
              aria-current={currentView === APP_VIEWS.WISHLIST ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center space-y-1 rounded-full px-1 py-2 text-[10px] font-semibold transition-colors ${
                currentView === APP_VIEWS.WISHLIST ? 'bg-brand-50 text-brand-700 font-bold' : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Icon name="heart" className="w-5 h-5" />
              <span>Saved</span>
            </button>

            <button 
              onClick={() => setCurrentView(APP_VIEWS.CART)}
              aria-current={currentView === APP_VIEWS.CART || currentView === APP_VIEWS.CHECKOUT ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center space-y-1 rounded-full px-1 py-2 text-[10px] font-semibold transition-colors ${
                currentView === APP_VIEWS.CART || currentView === APP_VIEWS.CHECKOUT ? 'bg-brand-50 text-brand-700 font-bold' : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Icon name="shopping-bag" className="w-5 h-5" />
              <span>Cart</span>
              {cart.length > 0 && (
                <span className="absolute right-1 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white">
                  {window.AjikeCart.itemCount(cart)}
                </span>
              )}
            </button>

            <button 
              onClick={() => setCurrentView(APP_VIEWS.ORDERS)}
              aria-current={currentView === APP_VIEWS.ORDERS ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center space-y-1 rounded-full px-1 py-2 text-[10px] font-semibold transition-colors ${
                currentView === APP_VIEWS.ORDERS ? 'bg-brand-50 text-brand-700 font-bold' : 'text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Icon name="truck" className="w-5 h-5" />
              <span>Tracker</span>
            </button>

          </nav>
          </>}
        </div>
      );
    }

    // Render the React application
    const root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(<App />);
