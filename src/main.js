import { Game } from './core/Game.js';

window.addEventListener('DOMContentLoaded', async () => {
    const game = new Game();

    try {
        // init() loads assets, then shows the start menu over the live world.
        await game.init();
        game.start();
        console.log("Game initialized — start menu shown.");
    } catch (error) {
        console.error("CRITICAL ERROR DURING GAME INIT:", error);
        const container = document.getElementById('game-container');
        container.innerHTML = `
            <div style="color: white; text-align: center; padding: 20px; font-family: sans-serif;">
                <h2>Failed to Load Game</h2>
                <p>${error.message}</p>
            </div>
        `;
    }
});
