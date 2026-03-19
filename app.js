document.addEventListener('DOMContentLoaded', () => {
    const POKEAPI_BASE_URL = 'https://pokeapi.co/api/v2/pokemon/';
    const MAX_POKEMON_ID = 898; // 截至 Gen 8 的寶可夢數量

    const playerCardElement = document.querySelector('.player-card');
    const opponentCardElement = document.querySelector('.opponent-card');
    const gameInfoElement = document.getElementById('game-info');
    const resetButton = document.getElementById('reset-button');

    let playerPokemon = null;
    let opponentPokemon = null;
    let isPlayerTurn = true;
    let gameEnded = false;

    // 寶可夢數據結構
    class Pokemon {
        constructor(id, name, hp, attack, imageUrl) {
            this.id = id;
            this.name = name;
            this.initialHp = hp;
            this.currentHp = hp;
            this.attack = attack;
            this.imageUrl = imageUrl;
        }

        takeDamage(damage) {
            this.currentHp -= damage;
            if (this.currentHp < 0) {
                this.currentHp = 0;
            }
            return this.currentHp;
        }
    }

    // 隨機獲取寶可夢 ID
    const getRandomPokemonId = () => Math.floor(Math.random() * MAX_POKEMON_ID) + 1;

    // 從 PokeAPI 獲取寶可夢資料
    async function fetchPokemonData(id) {
        try {
            const response = await fetch(`${POKEAPI_BASE_URL}${id}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            
            // 簡化 HP 和 Attack 計算，實際遊戲會更複雜
            const hp = data.stats.find(stat => stat.stat.name === 'hp').base_stat * 1.5; // 提高 HP
            const attack = data.stats.find(stat => stat.stat.name === 'attack').base_stat / 2; // 調整攻擊力
            const imageUrl = data.sprites.front_default || data.sprites.other['official-artwork'].front_default; // 優先使用官方圖

            return new Pokemon(
                data.id,
                data.name.charAt(0).toUpperCase() + data.name.slice(1), // 首字母大寫
                Math.floor(hp) + 50, // 確保有足夠血量
                Math.floor(attack) + 10, // 確保有攻擊力
                imageUrl
            );
        } catch (error) {
            console.error("Error fetching Pokemon data:", error);
            gameInfoElement.querySelector('p').textContent = "未能加載寶可夢資料，請重試。";
            return null;
        }
    }

    // 渲染卡牌資料
    function renderCard(cardElement, pokemon) {
        if (!pokemon) {
            cardElement.classList.add('empty');
            cardElement.querySelector('.pokemon-name').textContent = '載入失敗';
            cardElement.querySelector('.pokemon-image').src = 'https://via.placeholder.com/150?text=Error';
            cardElement.querySelector('.pokemon-hp').textContent = 'HP: ???';
            return;
        }

        cardElement.classList.remove('empty');
        cardElement.dataset.pokemonId = pokemon.id;
        cardElement.querySelector('.pokemon-name').textContent = pokemon.name;
        cardElement.querySelector('.pokemon-image').src = pokemon.imageUrl;
        cardElement.querySelector('.pokemon-hp').textContent = `HP: ${pokemon.currentHp}/${pokemon.initialHp}`;
        
        // 確保卡牌正面朝上 (如果遊戲開始時是背面)
        if (cardElement.classList.contains('opponent-card') && cardElement.classList.contains('flipped')) {
             cardElement.classList.remove('flipped');
        }
    }

    // 更新 HP 顯示
    function updateHpDisplay(cardElement, pokemon) {
        cardElement.querySelector('.pokemon-hp').textContent = `HP: ${pokemon.currentHp}/${pokemon.initialHp}`;
        // 如果 HP 歸零，增加死亡樣式
        if (pokemon.currentHp <= 0) {
            cardElement.classList.add('fainted');
        } else {
            cardElement.classList.remove('fainted');
        }
    }

    // 檢查遊戲是否結束
    function checkGameEnd() {
        if (playerPokemon.currentHp <= 0) {
            gameInfoElement.querySelector('p').textContent = `${playerPokemon.name} 無法再戰！你輸了！`;
            gameInfoElement.className = 'game-info game-over-lose';
            gameEnded = true;
            playerCardElement.classList.add('disabled');
        } else if (opponentPokemon.currentHp <= 0) {
            gameInfoElement.querySelector('p').textContent = `${opponentPokemon.name} 倒下了！你贏了！`;
            gameInfoElement.className = 'game-info game-over-win';
            gameEnded = true;
            playerCardElement.classList.add('disabled');
        }
    }

    // 玩家攻擊邏輯
    playerCardElement.addEventListener('click', async () => {
        if (gameEnded || !isPlayerTurn || !playerPokemon || !opponentPokemon) {
            return;
        }

        isPlayerTurn = false; // 禁用玩家點擊直到回合結束
        playerCardElement.classList.add('disabled'); // 視覺上禁用

        // 玩家卡牌 3D 翻轉動畫
        playerCardElement.classList.add('flipped');
        gameInfoElement.querySelector('p').textContent = `${playerPokemon.name} 發動了攻擊！`;

        await new Promise(resolve => setTimeout(resolve, 800)); // 等待翻轉動畫完成

        // 實際傷害計算
        opponentPokemon.takeDamage(playerPokemon.attack);
        updateHpDisplay(opponentCardElement, opponentPokemon);

        gameInfoElement.querySelector('p').textContent = `${playerPokemon.name} 對 ${opponentPokemon.name} 造成了 ${playerPokemon.attack} 傷害！`;

        // 檢查勝負
        checkGameEnd();
        if (gameEnded) {
            return;
        }

        // 延遲後恢復卡牌，並進行對手反擊
        setTimeout(async () => {
            playerCardElement.classList.remove('flipped'); // 翻回正面
            await new Promise(resolve => setTimeout(resolve, 500)); // 稍作等待

            // 對手攻擊
            gameInfoElement.querySelector('p').textContent = `${opponentPokemon.name} 準備反擊！`;
            opponentCardElement.classList.add('flipped'); // 對手卡牌翻轉

            await new Promise(resolve => setTimeout(resolve, 800));

            playerPokemon.takeDamage(opponentPokemon.attack);
            updateHpDisplay(playerCardElement, playerPokemon);

            gameInfoElement.querySelector('p').textContent = `${opponentPokemon.name} 對 ${playerPokemon.name} 造成了 ${opponentPokemon.attack} 傷害！`;
            
            checkGameEnd();
            if (gameEnded) {
                opponentCardElement.classList.remove('flipped');
                return;
            }

            // 對手卡牌翻回
            setTimeout(() => {
                opponentCardElement.classList.remove('flipped');
                gameInfoElement.querySelector('p').textContent = `輪到你的回合，${playerPokemon.name}！`;
                isPlayerTurn = true; // 重新啟用玩家點擊
                playerCardElement.classList.remove('disabled'); // 視覺上啟用
            }, 800);

        }, 1500); // 攻擊後的延遲
    });

    // 初始化遊戲
    async function initializeGame() {
        gameEnded = false;
        isPlayerTurn = true;
        gameInfoElement.className = 'game-info'; // 重置訊息樣式
        gameInfoElement.querySelector('p').textContent = "正在加載寶可夢，請稍候...";
        playerCardElement.classList.remove('disabled', 'fainted', 'flipped');
        opponentCardElement.classList.remove('disabled', 'fainted', 'flipped');


        const playerPokemonId = getRandomPokemonId();
        let opponentPokemonId = getRandomPokemonId();
        while (opponentPokemonId === playerPokemonId) { // 確保不與玩家寶可夢重複
            opponentPokemonId = getRandomPokemonId();
        }

        // 同步加載玩家和對手的寶可夢資料
        const [playerData, opponentData] = await Promise.all([
            fetchPokemonData(playerPokemonId),
            fetchPokemonData(opponentPokemonId)
        ]);

        playerPokemon = playerData;
        opponentPokemon = opponentData;

        if (playerPokemon && opponentPokemon) {
            renderCard(playerCardElement, playerPokemon);
            renderCard(opponentCardElement, opponentPokemon);
            // 對手卡牌初始時背面朝上
            opponentCardElement.classList.add('flipped');
            
            gameInfoElement.querySelector('p').textContent = `對手 ${opponentPokemon.name} 出現了！輪到你的回合，點擊 ${playerPokemon.name} 發動攻擊！`;
        } else {
            gameInfoElement.querySelector('p').textContent = "無法載入遊戲，請檢查網路或重試。";
            // 載入失敗時禁用玩家卡牌
            playerCardElement.classList.add('disabled');
        }
    }

    // 重置按鈕事件
    resetButton.addEventListener('click', initializeGame);

    // 首次載入遊戲
    initializeGame();
});