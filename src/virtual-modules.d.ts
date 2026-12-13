declare module "virtual:game-data" {
  import { GameDataSource } from "./domain/types";
  const gameData: GameDataSource;
  export default gameData;
}
