// 신청 화면에 보일 이미지. 예전에 섞여 있던 더미(cuda:*)·오등록 이미지를 빼려고 운영 저장소 이미지만 보인다.
// dguailab/decs(261104까지)와 dguailab/provi(261202부터) 둘 다 운영 저장소다. 둘 다 없으면 전체를 보인다.
export const USER_IMAGE_REPOSITORIES = ["dguailab/decs", "dguailab/provi"];

export function visibleUserImages(images) {
  const list = Array.isArray(images) ? images : [];
  const official = list.filter((im) => USER_IMAGE_REPOSITORIES.includes(im?.imageName));
  return official.length > 0 ? official : list;
}
