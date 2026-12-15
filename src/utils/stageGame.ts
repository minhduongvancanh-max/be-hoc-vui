/** The first game is at 2 and subsequent games start at 17, every five stages. */
export function isTrainStage(number = 0) {
  return number >= 17 && (number - 17) % 10 === 0;
}
