/* regions.js —— 英国邮编区（postcode area）的分组。
 *
 * 英国没有「州 / 省」这一层，Royal Mail 的邮编区本身就是一级分区（AB、AL、B…），
 * 所以这里按首字母分组（A–Z），既不打乱官方标识，也让 122 项能按字母快速定位。
 */

/** @param {string} area 邮编区代码，如 "AB"、"B"、"BT" */
export function groupOf(area) {
  return String(area).charAt(0).toUpperCase();
}
