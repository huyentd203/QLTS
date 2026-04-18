    const reviewPopup = document.getElementById("review-popup");
    const reviewOpenBtn = document.getElementById("review-open-btn");
    const reviewCloseBtn = document.getElementById("review-close-btn");
    const reviewSubmitBtn = document.getElementById("review-submit-btn");
    const reviewStars = document.querySelectorAll("#review-stars span");
    let selectedRating = 0;

    // Khi hover thì highlight tạm
    reviewStars.forEach(star => {
      star.addEventListener("mouseover", () => {
        const value = star.getAttribute("data-value");
        highlightStars(value);
      });

      star.addEventListener("mouseout", () => {
        highlightStars(selectedRating); // trở lại số sao đã chọn
      });

      // Khi click thì chọn hẳn
      star.addEventListener("click", () => {
        selectedRating = star.getAttribute("data-value");
        highlightStars(selectedRating);
        console.log("Chọn số sao:", selectedRating);
      });
    });

    function highlightStars(rating) {
      reviewStars.forEach(star => {
        if (star.getAttribute("data-value") <= rating) {
          star.classList.add("active");
        } else {
          star.classList.remove("active");
        }
      });
    }



    // Mở popup
    reviewOpenBtn.onclick = () => {
      reviewPopup.style.display = "flex";
    }

    // Đóng popup
    reviewCloseBtn.onclick = () => {
      reviewPopup.style.display = "none";
    };

    // Gửi đánh giá
    // Gửi đánh giá
    reviewSubmitBtn.onclick = async () => {
      const content = document.getElementById("review-input").value.trim();

      if (!selectedRating) {
        alert("Vui lòng chọn số sao trước khi gửi!");
        return;
      }
      if (!content) {
        alert("Vui lòng nhập nội dung đánh giá!");
        return;
      }

      try {
        const response = await fetch("/user/tram/review/addComment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: userInfo.manguoidung,   // cái này bạn render sẵn từ EJS
            stationId: idSile,    // lưu id trạm đang mở slide
            rate: selectedRating,
            content: content,
          }),
        });

        const result = await response.json();
        if (result.success) {
          alert("Cảm ơn bạn đã đánh giá!");
          reviewPopup.style.display = "none";
          loadReviews(idSile); // reload danh sách đánh giá
        } else {
          alert("Gửi đánh giá thất bại: " + result.error);
        }
      } catch (err) {
        console.error("Fetch API lỗi:", err);
        alert("Không thể gửi đánh giá, vui lòng thử lại.");
      }
    };



    const map = L.map('map');
    let userMarker = null;
    let routingControl = null;
    let userPosition = null;
    let destinationMarker = null;
    let stationMarkers = [];
    const compatibleStations = <%- JSON.stringify(compatibleStations||[]) %>;
    const commentList = <%- JSON.stringify(commentList||[]) %>;
    const otherStations = <%- JSON.stringify(otherStations||[]) %>;
    const stations = <%- JSON.stringify(stations||[]) %>;
    const allStations = <%- JSON.stringify(allStations||[]) %>;
    const exitButton = document.getElementById('exitRoutingButton');
    const stationList = document.getElementById('stationList');
    const showStationsButton = document.getElementById('showStationsButton');
    const radiusInput = document.getElementById('radiusInput');
    const exitListButton = document.getElementById('exitListButton');
    const accountButton = document.getElementById('accountButton');
    const accountPopup = document.getElementById('accountPopup');
    const infoButton = document.getElementById('infoButton');
    const logoutButton = document.getElementById('logoutButton');
    document.getElementById('centerUserButton').addEventListener('click', centerToUser);

    // Hiển thị/Ẩn popup khi nhấn nút "Tài khoản"
    accountButton.onclick = () => {
      accountPopup.style.display =
        accountPopup.style.display === 'block' ? 'none' : 'block';
    };

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Tạo icon tùy chỉnh cho vị trí hiện tại
    const currentLocationIcon = L.divIcon({
      className: 'current-location-icon',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    // Tạo icon tùy chỉnh cho điểm đích
    const destinationIcon = L.divIcon({
      className: 'destination-icon',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    var redIcon = L.icon({
      iconUrl: '/icon/red.png',  // Đường dẫn đến tệp PNG của marker
      iconSize: [50, 50],  // Kích thước của marker (theo chiều rộng và chiều cao)
      iconAnchor: [16, 32],  // Điểm neo của marker
      popupAnchor: [0, -32],  // Vị trí của popup so với marker
    });

    var blueIcon = L.icon({
      iconUrl: '/icon/blue.png',  // Đường dẫn đến tệp PNG của marker
      iconSize: [50, 50],  // Kích thước của marker (theo chiều rộng và chiều cao)
      iconAnchor: [16, 32],  // Điểm neo của marker
      popupAnchor: [0, -32],  // Vị trí của popup so với marker
    });

    var greenIcon = L.icon({
      iconUrl: '/icon/green.png',  // Đường dẫn đến tệp PNG của marker
      iconSize: [50, 50],  // Kích thước của marker (theo chiều rộng và chiều cao)
      iconAnchor: [16, 32],  // Điểm neo của marker
      popupAnchor: [0, -32],  // Vị trí của popup so với marker
    });


    exitListButton.addEventListener('click', () => {
      stationList.style.display = 'none';
    });
    // sử dụng công thức Haversine để tính khoảng cách
    function calculateDistance(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    }

    function viewStation(marker) {
      map.setView(marker.getLatLng(), 16);
      marker.openPopup();
    }


    function findAndViewStation(lat, lng) {
      const targetMarker = stationMarkers.find(marker => {
        const pos = marker.getLatLng();
        return pos.lat === lat && pos.lng === lng;
      });
      if (targetMarker) {
        viewStation(targetMarker);
      }
    }

    showStationsButton.addEventListener('click', showNearbyStations);
    radiusInput.addEventListener('change', showNearbyStations);

    function updateUserLocation(position) {
      userPosition = [position.coords.latitude, position.coords.longitude];

      if (userMarker) {
        map.removeLayer(userMarker);
      }

      userMarker = L.marker(userPosition, {
        icon: currentLocationIcon,
        zIndexOffset: 1000 // Đảm bảo marker luôn hiển thị trên cùng
      })
        .addTo(map)
        .bindPopup('Vị trí của bạn');
    }

    function centerToUser() {
      if (userPosition) {
        map.setView(userPosition, 15);
      }
    }

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(function (position) {
        updateUserLocation(position);
        centerToUser();

        if (stations.length > 0) {
          createMarker(stations, blueIcon, '');
        } else {
          createMarker(compatibleStations, greenIcon, '(Phù hợp)');
          createMarker(otherStations, redIcon, '');
        }

        const selectedTramId = "<%= selectedTramId || '' %>";
        if (selectedTramId) {
          const selected = allStations.find(t => t.matramsac == selectedTramId);
          if (selected) openStationSlide(selected);
        }

      }, function () {
        map.setView([10.762622, 106.660172], 10);
        alert("Không thể lấy vị trí của bạn. Vui lòng kiểm tra quyền truy cập vị trí.");
      });

      navigator.geolocation.watchPosition(function (position) {
        updateUserLocation(position);
      });
    } else {
      map.setView([10.762622, 106.660172], 10);
      alert("Trình duyệt của bạn không hỗ trợ định vị.");
    }

    function exitRouting() {
      if (routingControl) {
        map.removeControl(routingControl);
        routingControl = null;
      }
      if (destinationMarker) {
        map.removeLayer(destinationMarker);
        destinationMarker = null;
      }
      exitButton.style.display = 'none';
      centerToUser();
    }

    function createRoute(destLat, destLng) {
      map.closePopup();
      if (!userPosition) {
        alert("Vui lòng cho phép truy cập vị trí để sử dụng tính năng chỉ đường");
        return;
      }

      if (routingControl) {
        exitRouting();
      }

      exitButton.style.display = 'block';

      // Tạo marker cho điểm đích
      destinationMarker = L.marker([destLat, destLng], {
        icon: destinationIcon
      }).addTo(map);

      const bounds = L.latLngBounds([
        [userPosition[0], userPosition[1]],
        [destLat, destLng]
      ]);


      routingControl = L.Routing.control({
        waypoints: [
          L.latLng(userPosition[0], userPosition[1]),
          L.latLng(destLat, destLng)
        ],
        router: L.Routing.osrmv1({
          serviceUrl: 'https://router.project-osrm.org/route/v1',
          profile: 'driving'
        }),
        geocoder: L.Control.Geocoder.nominatim(),
        routeWhileDragging: true,
        reverseWaypoints: true,
        showAlternatives: true,
        createMarker: function () { return null; },
        altLineOptions: {
          styles: [
            { color: 'black', opacity: 0.15, weight: 9 },
            { color: 'white', opacity: 0.8, weight: 6 },
            { color: 'blue', opacity: 0.5, weight: 2 }
          ]
        },
        containerClassName: 'custom-routing-container'
      }
      ).addTo(map);

      routingControl.on('routesfound', function (e) {
        const routes = e.routes;
        const bounds = L.latLngBounds(routes[0].coordinates);
        map.fitBounds(bounds, {
          padding: [50, 50],
          maxZoom: 15
        });
      });
    }
    const markerStyles = `
.marker-selected {
  filter: brightness(1.6) drop-shadow(0 0 15px rgba(255, 107, 107, 1));
  transform: scale(1.3);
  transition: all 0.3s ease;
  z-index: 10000 !important;
}
`;

    const styleSheet = document.createElement("style");
    styleSheet.type = "text/css";
    styleSheet.innerText = markerStyles;
    document.head.appendChild(styleSheet);

    // Biến lưu marker đang được chọn
    let selectedMarker = null;

    // Cập nhật hàm createMarker
    function createMarker(stations, icon, inf) {
      stations.forEach(station => {
        const marker = L.marker([station.vido, station.kinhdo], {
          icon: icon,
        })
          .addTo(map)
          .on('click', () => {
            // Xóa highlight của marker trước đó
            if (selectedMarker) {
              const oldElement = selectedMarker.getElement();
              if (oldElement) {
                oldElement.classList.remove('marker-selected');
              }
            }

            // Highlight marker hiện tại
            const markerElement = marker.getElement();
            if (markerElement) {
              markerElement.classList.add('marker-selected');
            }
            selectedMarker = marker;

            // Mở slide
            history.pushState({}, '', `/user/tram/${station.matramsac}`);
            openStationSlide(station);
          });

        stationMarkers.push(marker);
      });
    }

    const searchBox = document.getElementById('search-box');
    const searchResults = document.getElementById('search-results');
    let searchTimeout = null;

    searchBox.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        const searchTerm = searchBox.value.trim();
        if (searchTerm.length > 0) {
          displaySearchResults(searchStations(searchTerm));
        } else {
          searchResults.innerHTML = '';
          searchResults.style.display = 'none';
        }
      }, 300); // Chờ 300ms sau khi người dùng ngừng nhập
    });

    function searchStations(searchTerm) {
      // Lấy vị trí hiện tại của người dùng
      if (!userPosition) {
        alert("Vui lòng cho phép truy cập vị trí để tìm kiếm");
        return [];
      }
      const lowerTerm = searchTerm.toLowerCase();
      // Lọc trực tiếp từ danh sách stations
      const filteredStations = allStations.filter(station => {
        return station.tentramsac.toLowerCase().includes(lowerTerm) ||
          station.diachi.toLowerCase().includes(lowerTerm) ||
          station.tenhangxe.toLowerCase().includes(lowerTerm) ||
          station.chuansac_info.some(info => info.loaisac.toLowerCase().includes(lowerTerm));
      });

      // Sắp xếp theo khoảng cách
      const sortedStations = filteredStations.map(station => ({
        ...station,
        distance: calculateDistance(userPosition[0], userPosition[1], station.vido, station.kinhdo)
      })).sort((a, b) => a.distance - b.distance);

      return sortedStations;
    }

    function displaySearchResults(results) {
      searchResults.innerHTML = '';
      if (results.length > 0) {
        results.forEach(station => {
          const resultItem = document.createElement('div');
          resultItem.classList.add('search-result-item');
          resultItem.innerHTML = `
                                                       <strong>${station.tentramsac}</strong><br>
                                                       <span class="search-result-distance">Cách ${station.distance.toFixed(1)} km</span><br>
                                                       Hãng: ${station.tenhangxe}<br>
                                                       Địa chỉ: ${station.diachi}<br>
                                                       Chuẩn sạc: ${station.chuansac_info.map(info => `${info.loaisac} (${info.congsuattoithieu} - ${info.congsuattoida} kW) (số lượng: ${info.soluong})`).join(', ')}
                                                   `;
          resultItem.addEventListener('click', () => {
            viewStation(stationMarkers.find(marker => marker.getLatLng().lat === station.vido && marker.getLatLng().lng === station.kinhdo));
            searchBox.value = '';
            searchResults.style.display = 'none';
            openStationSlide(station.matramsac);
          });
          searchResults.appendChild(resultItem);
        });
        searchResults.style.display = 'block';
      } else {
        searchResults.innerHTML = '<div class="search-result-item">Không tìm thấy kết quả</div>';
        searchResults.style.display = 'block';
      }
    }

    async function loadReviews(stationId) {
      // commentList giả sử đã được render sẵn từ server hoặc fetch bằng AJAX
      const response = await fetch(`/user/tram/review/${stationId}`);
      const data = await response.json();
      console.log(data);

      // kiểm tra success
      if (!data.success) {
        console.error("Lỗi khi fetch reviews");
        return;
      }

      const reviews = data.comments; // lấy mảng comments

      const reviewListDiv = document.getElementById("reviewList");
      reviewListDiv.innerHTML = ""; // xóa nội dung cũ

      if (reviews.length === 0) {
        reviewListDiv.innerHTML = "<p>Chưa có đánh giá</p>";
        document.getElementById("slideRating").innerText = "0.0";
        document.getElementById("slideReviewCount").innerText = "(0)";
        return;
      }

      // Tính rating trung bình
      const avgRating = (
        reviews.reduce((sum, r) => sum + r.danhgia, 0) / reviews.length
      ).toFixed(1);

      document.getElementById("slideRating").innerText = avgRating;
      document.getElementById("slideReviewCount").innerText = `(${reviews.length})`;

      // Render danh sách đánh giá
      reviews.forEach(r => {
        const stars = "★".repeat(r.danhgia) + "☆".repeat(5 - r.danhgia);
        const reviewItem = document.createElement("div");
        reviewItem.className = "review-item";
        reviewItem.innerHTML = `
                        <div class="review">
                          <div class="review-header">
                            <div class="review-avatar">
                              ${r.avt_url && r.avt_url.trim() !== ""
            ? `<img src="${r.avt_url}" class="review-avatar-img" alt="Avatar">`
            : `<span class="avatar-text">
                                    ${r.tennguoidung.trim().split(" ").pop().charAt(0).toUpperCase()}
                                </span>`}
                            </div>

                            <div class="review-info">
                              <div class="review-name">${r.tennguoidung}</div>
                              <div class="review-meta">
                                <span class="review-stars">${stars}</span>
                                <span class="review-time"></span>
                              </div>
                            </div>
                          </div>
                          <div class="review-content">${r.noidung}</div>
                        </div>
                       `;
        reviewListDiv.appendChild(reviewItem);
      });
    }
    let idSile = "";
    function openStationSlide(station) {
      document.getElementById("stationSlide").classList.add("open");
      document.getElementById("slideTitle").innerText = station.tentramsac;
      idSile = station.matramsac;
      document.getElementById("slideImage").src = station.img_url || "icon/default.png";
      document.getElementById("slideAddress").innerText = station.diachi;
      document.getElementById("routeButton").onclick = () => {
        createRoute(station.vido, station.kinhdo);
      };

      const openTime = station.giomo ? station.giomo.substring(0, 5) : "N/A";
      const closeTime = station.giodong ? station.giodong.substring(0, 5) : "N/A";
      document.getElementById("slideTime").innerText = openTime + " - " + closeTime;

      const chargingInfo = station.chuansac_info.map(info =>
        `${info.loaisac} (${info.congsuattoithieu}-${info.congsuattoida} kW, SL: ${info.soluong})`
      ).join(", ");
      document.getElementById("slideCharging").innerText = chargingInfo;

      // rating giả lập
      document.getElementById("slideRating").innerText = station.rating || "4.5";
      document.getElementById("slideReviewCount").innerText = station.review_count ? `(${station.review_count})` : "(0)";

      // load review nếu có API
      loadReviews(station.matramsac);
    }
    function closeSlide() {
      document.getElementById("stationSlide").classList.remove("open");
      if (selectedMarker) {
        const markerElement = selectedMarker.getElement();
        if (markerElement) {
          markerElement.classList.remove('marker-selected');
        }
        selectedMarker = null;
      }
    }
    function showTab(tab) {
      // Ẩn tất cả tab
      document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));
      document.getElementById(tab + "Tab").classList.add("active");

      // Cập nhật trạng thái nút
      document.querySelectorAll(".tab-buttons button").forEach(btn => btn.classList.remove("active"));
      event.target.classList.add("active");

      // Lấy phần ảnh bìa
      const slideCover = document.querySelector(".slide-cover");

      // 👉 Nếu đang ở tab "reviews" thì ẩn ảnh, ngược lại thì hiện lại
      if (tab === "reviews") {
        slideCover.style.display = "none";
      } else {
        slideCover.style.display = "block";
      }
    }
