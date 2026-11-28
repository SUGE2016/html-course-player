export function validateSettings(value, pageCount) {
  if (!value || typeof value !== 'object' || typeof value.chapter !== 'string' || !value.chapter.trim() || value.chapter.length > 100) throw Error('请填写 chapter。');
  const url = new URL(value.origin);
  if (url.protocol !== 'http:' || !['127.0.0.1','localhost'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('教师互动服务须使用本机 HTTP 地址。');
  if (!Array.isArray(value.points) || value.points.length > 2000) throw Error('points 应为页码、题目 ID、入口文字的数组。');
  const points = value.points.map(point => {
    if (!Array.isArray(point) || point.length !== 3 || !Number.isInteger(point[0]) || point[0] < 1 || point[0] > pageCount || typeof point[1] !== 'string' || !/^[\w.-]{1,100}$/.test(point[1]) || typeof point[2] !== 'string' || !point[2].trim() || point[2].length > 80) throw Error('提问点的页码、题目 ID 或入口文字不正确。');
    return [...point];
  });
  return {chapter:value.chapter.trim(),origin:url.origin,points};
}
