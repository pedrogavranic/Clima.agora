const form = document.querySelector('#search-form');
const input = document.querySelector('#city-input');
const apiKeyInput = document.querySelector('#api-key-input');
const clearApiKeyButton = document.querySelector('#clear-api-key');
const toggleApiVisibilityButton = document.querySelector('#toggle-api-visibility');
const useDemoButton = document.querySelector('#use-demo');
const useLocationButton = document.querySelector('#use-location');
const toggleUnitsButton = document.querySelector('#toggle-units');
const toggleThemeButton = document.querySelector('#toggle-theme');
const copySummaryButton = document.querySelector('#copy-summary');
const quickCityButtons = document.querySelectorAll('.quick-city');
const statusMessage = document.querySelector('#status');
const submitButton = form?.querySelector('button');
const DEFAULT_CITY = 'São Paulo';
const STORAGE_KEY = 'owmApiKey';
const THEME_KEY = 'climaTheme';
const UNIT_SYSTEMS = {
	metric: { label: '°C', speedSuffix: 'km/h', distanceSuffix: 'km', convertTemp: value => value, convertSpeed: value => value * 3.6, convertDistance: value => value / 1000 },
	imperial: { label: '°F', speedSuffix: 'mph', distanceSuffix: 'mi', convertTemp: value => (value * 9) / 5 + 32, convertSpeed: value => (value * 3.6) * 0.621371, convertDistance: value => (value / 1000) * 0.621371 }
};
let useMetric = true;
let currentCity = DEFAULT_CITY;
let weatherRefreshInterval = null;

function safeStorageGet(key) {
	try {
		return window.localStorage.getItem(key) || '';
	} catch (error) {
		return '';
	}
}

function safeStorageSet(key, value) {
	try {
		window.localStorage.setItem(key, value);
	} catch (error) {
		// Ignored in locked or restricted environments.
	}
}

function safeStorageRemove(key) {
	try {
		window.localStorage.removeItem(key);
	} catch (error) {
		// Ignored in locked or restricted environments.
	}
}

function getApiKey() {
	const value = (apiKeyInput?.value || '').trim();
	if (value) {
		safeStorageSet(STORAGE_KEY, value);
	} else {
		safeStorageRemove(STORAGE_KEY);
	}
	return value;
}

function setLoadingState(isLoading) {
	if (!submitButton) return;
	submitButton.disabled = isLoading;
	submitButton.textContent = isLoading ? 'Buscando...' : 'Buscar';
	submitButton.style.opacity = isLoading ? '0.8' : '1';
}

function getUnits() {
	return useMetric ? UNIT_SYSTEMS.metric : UNIT_SYSTEMS.imperial;
}

function formatTemperature(value) {
	const number = Number(value ?? 0);
	return Math.round(getUnits().convertTemp(number));
}

function formatWind(speed) {
	const converted = getUnits().convertSpeed(Number(speed || 0));
	return `${Math.round(converted)} ${getUnits().speedSuffix}`;
}

function formatVisibility(distance) {
	const converted = getUnits().convertDistance(Number(distance || 0));
	return `${Math.round(converted)} ${getUnits().distanceSuffix}`;
}

function isValidCityInput(cityName) {
	// Rejeitar entradas muito curtas, com números ou caracteres especiais inválidos
	if (!cityName || cityName.length < 2) return false;
	// Permitir apenas letras, espaços, hífens e acentos
	return /^[a-záàâãéèêíïóôõöúçñA-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ\s\-']+$/.test(cityName);
}

function stopWeatherRefresh() {
	if (weatherRefreshInterval) {
		clearInterval(weatherRefreshInterval);
		weatherRefreshInterval = null;
	}
}

function startWeatherRefresh(city) {
	stopWeatherRefresh();
	// Auto-atualizar clima a cada 5 minutos
	weatherRefreshInterval = setInterval(() => {
		searchWeather(city);
	}, 5 * 60 * 1000);
}

function updateUnitToggle() {
	if (toggleUnitsButton) {
		toggleUnitsButton.textContent = getUnits().label;
		toggleUnitsButton.setAttribute('aria-label', useMetric ? 'Alternar para unidades em Fahrenheit' : 'Alternar para unidades em Celsius');
	}
	const unitBadge = document.querySelector('.unit');
	if (unitBadge) unitBadge.textContent = getUnits().label;
}

function applyTheme(theme) {
	document.body.classList.toggle('theme-dark', theme === 'dark');
	safeStorageSet(THEME_KEY, theme);
	if (toggleThemeButton) {
		toggleThemeButton.textContent = theme === 'dark' ? 'Claro' : 'Tema';
	}
}

const savedApiKey = safeStorageGet(STORAGE_KEY);
const savedTheme = safeStorageGet(THEME_KEY) || 'light';
if (savedTheme === 'dark') applyTheme('dark');
if (savedApiKey && apiKeyInput) {
	apiKeyInput.value = savedApiKey;
}

apiKeyInput?.addEventListener('input', () => {
	const value = getApiKey();
	if (value) {
		statusMessage.textContent = 'Chave salva localmente. Clique em Buscar para consultar clima real.';
	} else {
		statusMessage.textContent = 'Digite uma cidade para consultar a previsão.';
	}
});

apiKeyInput?.addEventListener('change', () => {
	const apiKey = getApiKey();
	if (apiKey && apiKey !== 'YOUR_OPENWEATHERMAP_API_KEY' && apiKey !== 'SEU_TOKEN_AQUI') {
		statusMessage.textContent = '✓ Chave de API atualizada! Buscando clima em tempo real...';
		searchWeather(currentCity);
	}
});

clearApiKeyButton?.addEventListener('click', () => {
	apiKeyInput.value = '';
	safeStorageRemove(STORAGE_KEY);
	statusMessage.textContent = 'Chave da API removida. O app voltou para o modo demonstração.';
	input.focus();
});

toggleApiVisibilityButton?.addEventListener('click', () => {
	const isPassword = apiKeyInput.type === 'password';
	apiKeyInput.type = isPassword ? 'text' : 'password';
	toggleApiVisibilityButton.textContent = isPassword ? 'Ocultar' : 'Mostrar';
	toggleApiVisibilityButton.setAttribute('aria-label', isPassword ? 'Ocultar chave da API' : 'Mostrar chave da API');
	apiKeyInput.focus();
});

useDemoButton?.addEventListener('click', () => {
	apiKeyInput.value = '';
	safeStorageRemove(STORAGE_KEY);
	statusMessage.textContent = 'Modo demonstração ativado. Adicione sua API do OpenWeatherMap para consultar dados reais.';
	applyDemoWeather(input.value.trim() || DEFAULT_CITY);
	input.focus();
});

input?.addEventListener('input', () => {
	if (!input.value.trim()) {
		statusMessage.textContent = 'Digite uma cidade para consultar a previsão.';
	}
});

quickCityButtons.forEach((button) => {
	button.addEventListener('click', () => {
		const city = button.dataset.city;
		if (!city) return;
		input.value = city;
		searchWeather(city);
	});
});

useLocationButton?.addEventListener('click', () => {
	if (!navigator.geolocation) {
		statusMessage.textContent = 'Seu navegador não suporta geolocalização.';
		return;
	}

	statusMessage.textContent = 'Buscando sua localização...';
	setLoadingState(true);
	navigator.geolocation.getCurrentPosition(
		async (position) => {
			const { latitude, longitude } = position.coords;
			await searchWeatherByCoordinates(latitude, longitude);
		},
		() => {
			statusMessage.textContent = 'Não foi possível acessar sua localização. Tente outra cidade.';
			setLoadingState(false);
		}
	);
});

toggleUnitsButton?.addEventListener('click', () => {
	useMetric = !useMetric;
	updateUnitToggle();
	if (input.value.trim()) {
		searchWeather(input.value.trim());
	} else {
		searchWeather(DEFAULT_CITY);
	}
});

toggleThemeButton?.addEventListener('click', () => {
	const nextTheme = document.body.classList.contains('theme-dark') ? 'light' : 'dark';
	applyTheme(nextTheme);
});

copySummaryButton?.addEventListener('click', async () => {
	const location = document.querySelector('#location')?.textContent || 'Localização';
	const temp = document.querySelector('#temperature')?.textContent || '--';
	const condition = document.querySelector('#condition')?.textContent || 'Clima';
	const summary = `${location}: ${temp}${getUnits().label} e ${condition.toLowerCase()}.`;
	try {
		await navigator.clipboard.writeText(summary);
		statusMessage.textContent = 'Resumo do clima copiado para a área de transferência.';
	} catch (error) {
		statusMessage.textContent = 'Não foi possível copiar o resumo do clima.';
	}
});

function createFallbackForecast() {
	const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
	const icons = ['☀', '☁', '☂', '☁', '☀', '❄', '☀'];
	const types = ['clear', 'clouds', 'rain', 'clouds', 'clear', 'snow', 'clear'];
	const maxTemps = [28, 27, 24, 23, 25, 27, 29];
	const minTemps = [19, 18, 17, 16, 17, 18, 19];
	const baseDate = new Date();

	return Array.from({ length: 7 }, (_, index) => {
		const date = new Date(baseDate);
		date.setDate(baseDate.getDate() + index);

		return {
			label: index === 0 ? 'Hoje' : dayNames[date.getDay()],
			date: `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`,
			icon: icons[index],
			max: maxTemps[index],
			min: minTemps[index],
			type: types[index],
		};
	});
}

const fallbackDays = createFallbackForecast();

function pad(value) {
	return String(value).padStart(2, '0');
}

function getForecastLabel(timestamp, index) {
	const date = new Date(timestamp * 1000);
	const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
	return index === 0 ? 'Hoje' : dayNames[date.getDay()];
}

function getForecastDate(timestamp) {
	const date = new Date(timestamp * 1000);
	return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

function buildForecastFromApi(items = []) {
	if (!items || !items.length) return fallbackDays;

	const days = [];
	const seenDates = new Set();

	for (const item of items) {
		const date = new Date(item.dt * 1000);
		const dateKey = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

		if (seenDates.has(dateKey)) continue;
		seenDates.add(dateKey);

		const weatherId = item.weather?.[0]?.id ?? 800;
		const meta = getWeatherMeta(weatherId);

		days.push({
			label: getForecastLabel(item.dt, days.length),
			date: getForecastDate(item.dt),
			icon: meta.icon,
			max: Number(item.main?.temp_max ?? item.main?.temp ?? 0),
			min: Number(item.main?.temp_min ?? item.main?.temp ?? 0),
			type: meta.theme,
		});

		if (days.length >= 7) break;
	}

	return days.length ? days : fallbackDays;
}

function getFallbackWeather(cityName = DEFAULT_CITY) {
	const now = new Date();
	const sunrise = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 18).getTime() / 1000);
	const sunset = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 17, 48).getTime() / 1000);

	return {
		name: cityName,
		sys: { country: 'BR', sunrise, sunset },
		weather: [{ id: 800, description: 'ensolarado' }],
		main: { temp: 28, feels_like: 30, humidity: 61 },
		wind: { speed: 4 },
		visibility: 10000,
	};
}

function renderForecast(days = []) {
	const forecastWrapper = document.querySelector('#forecast-list');
	if (!forecastWrapper) return;

	const data = Array.isArray(days) && days.length ? days : fallbackDays;
	forecastWrapper.innerHTML = data.map((day, index) => `
		<div class="forecast-day ${index === 0 ? 'today' : ''}">
			<span class="day-name">${day.label}</span><span class="day-date">${day.date}</span>
			<span class="forecast-icon ${day.type || 'clear'}">${day.icon}</span>
			<div class="forecast-temps"><strong>${formatTemperature(day.max)}${getUnits().label}</strong><span>${formatTemperature(day.min)}${getUnits().label}</span></div>
		</div>`).join('');
}

function formatTime(value) {
	if (!value) return '--:--';
	const date = new Date(value * 1000);
	return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function toTitleCase(text = '') {
	return text.toLowerCase().replace(/(^\w|\s\w)/g, (match) => match.toUpperCase());
}

function getWeatherMeta(weatherId = 800) {
	if (weatherId >= 200 && weatherId < 300) return { theme: 'rain', icon: 'ϟ', label: 'Trovoada' };
	if (weatherId >= 300 && weatherId < 600) return { theme: 'rain', icon: '☂', label: 'Chuva' };
	if (weatherId >= 600 && weatherId < 700) return { theme: 'snow', icon: '❄', label: 'Neve' };
	if (weatherId >= 700 && weatherId < 800) return { theme: 'clouds', icon: '≋', label: 'Neblina' };
	if (weatherId === 800) return { theme: 'clear', icon: '☀', label: 'Ensolarado' };
	if (weatherId >= 801 && weatherId <= 804) return { theme: 'clouds', icon: '☁', label: 'Nublado' };
	return { theme: 'clear', icon: '☀', label: 'Clima' };
}

function setWeatherTheme(theme = 'clear') {
	document.body.classList.remove('weather-clear', 'weather-clouds', 'weather-rain', 'weather-snow');
	document.body.classList.add(`weather-${theme}`);
}

function updateWeather(data) {
	const meta = getWeatherMeta(data.weather?.[0]?.id ?? 800);
	const description = data.weather?.[0]?.description || meta.label;

	setWeatherTheme(meta.theme);
	document.querySelector('#location').textContent = data.name || DEFAULT_CITY;
	document.querySelector('#temperature').textContent = formatTemperature(data.main.temp);
	document.querySelector('#current-icon').textContent = meta.icon;
	document.querySelector('#condition').textContent = toTitleCase(description);
	document.querySelector('#feels-like').textContent = `Sensação de ${formatTemperature(data.main.feels_like)}${getUnits().label}`;
	document.querySelector('#humidity').textContent = `${Math.round(data.main.humidity)}%`;
	document.querySelector('#wind').textContent = formatWind(data.wind?.speed);
	document.querySelector('#visibility').textContent = formatVisibility(data.visibility);
	document.querySelector('#sunrise').textContent = formatTime(data.sys?.sunrise);
	document.querySelector('#sunset').textContent = formatTime(data.sys?.sunset);
	document.querySelector('#updated').textContent = 'Atualizado agora';
}

function applyDemoWeather(cityName) {
	const demoCity = cityName || DEFAULT_CITY;
	const demoData = getFallbackWeather(demoCity);
	updateWeather(demoData);
	statusMessage.textContent = 'Modo demonstração ativado. Adicione sua API do OpenWeatherMap para consultar dados reais.';
}

async function fetchWeatherJson(url, timeoutMs = 12000) {
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

	try {
		const response = await fetch(url, { signal: controller.signal });
		const data = await response.json();
		return { response, data };
	} finally {
		clearTimeout(timeoutId);
	}
}

async function searchWeather(city) {
	const cityName = city || DEFAULT_CITY;
	
	// Validar entrada
	if (!isValidCityInput(cityName)) {
		statusMessage.textContent = 'Digite um nome de cidade válido (apenas letras e espaços).';
		applyDemoWeather(cityName);
		return;
	}

	const apiKey = getApiKey();

	if (!apiKey || apiKey === 'YOUR_OPENWEATHERMAP_API_KEY' || apiKey === 'SEU_TOKEN_AQUI') {
		setLoadingState(false);
		statusMessage.textContent = '⚠️ Cole sua chave de API do OpenWeatherMap para ver o clima em tempo real.';
		applyDemoWeather(cityName);
		return;
	}

	setLoadingState(true);
	statusMessage.textContent = 'Buscando clima...';
	currentCity = cityName;

	try {
		const [currentResult, forecastResult] = await Promise.all([
			fetchWeatherJson(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(cityName)}&appid=${apiKey}&units=metric&lang=pt`),
			fetchWeatherJson(`https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(cityName)}&appid=${apiKey}&units=metric&lang=pt`)
		]);

		if (!currentResult.response.ok) {
			throw new Error(currentResult.data.message || 'Cidade não encontrada');
		}

		const currentData = currentResult.data;
		const forecastData = forecastResult.data;

		if (forecastData.list && forecastData.list.length) {
			renderForecast(buildForecastFromApi(forecastData.list));
		}

		updateWeather(currentData);
		statusMessage.textContent = `✓ Clima de ${currentData.name} atualizado em tempo real.`;
		startWeatherRefresh(cityName);
	} catch (error) {
		if (error.name === 'AbortError') {
			statusMessage.textContent = 'A consulta demorou demais. Tente novamente.';
		} else {
			statusMessage.textContent = `❌ Cidade não encontrada. Verifique a digitação: "${cityName}"`;
		}
		applyDemoWeather(cityName);
	} finally {
		setLoadingState(false);
	}
}

async function searchWeatherByCoordinates(latitude, longitude) {
	const apiKey = getApiKey();
	if (!apiKey || apiKey === 'YOUR_OPENWEATHERMAP_API_KEY' || apiKey === 'SEU_TOKEN_AQUI') {
		setLoadingState(false);
		applyDemoWeather('Minha localização');
		return;
	}

	try {
		const [currentResult, forecastResult] = await Promise.all([
			fetchWeatherJson(`https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric&lang=pt`),
			fetchWeatherJson(`https://api.openweathermap.org/data/2.5/forecast?lat=${latitude}&lon=${longitude}&appid=${apiKey}&units=metric&lang=pt`)
		]);

		if (!currentResult.response.ok) {
			throw new Error(currentResult.data.message || 'Localização não encontrada');
		}

		const currentData = currentResult.data;
		const forecastData = forecastResult.data;

		if (forecastData.list && forecastData.list.length) {
			renderForecast(buildForecastFromApi(forecastData.list));
		}

		updateWeather(currentData);
		input.value = currentData.name || 'Minha localização';
		statusMessage.textContent = 'Localização atualizada com sucesso.';
	} catch (error) {
		statusMessage.textContent = 'Não foi possível buscar a sua localização.';
		applyDemoWeather('Minha localização');
	} finally {
		setLoadingState(false);
	}
}

form.addEventListener('submit', (event) => {
	event.preventDefault();
	const city = input.value.trim();
	if (!city) {
		statusMessage.textContent = 'Digite uma cidade antes de buscar.';
		input.focus();
		return;
	}
	if (!isValidCityInput(city)) {
		statusMessage.textContent = 'Use apenas letras e espaços para o nome da cidade.';
		input.focus();
		return;
	}
	searchWeather(city);
});

updateUnitToggle();
renderForecast(fallbackDays);
setWeatherTheme('clear');
updateUnitToggle();
applyTheme(savedTheme === 'dark' ? 'dark' : 'light');

// Mostrar mensagem se não tem API key
const apiKey = safeStorageGet(STORAGE_KEY);
if (!apiKey || apiKey === 'YOUR_OPENWEATHERMAP_API_KEY' || apiKey === 'SEU_TOKEN_AQUI') {
	statusMessage.textContent = '📍 Cole sua chave de API do OpenWeatherMap acima para ativar dados em tempo real.';
}

searchWeather(DEFAULT_CITY);

// Cleanup quando a página é descarregada
window.addEventListener('beforeunload', () => {
	stopWeatherRefresh();
});
