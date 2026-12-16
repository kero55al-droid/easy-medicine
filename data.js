/* Easy Medicine — video library data.
   To add a video: drop the mp4 in the video/ folder and add one entry below. */
window.EM = {
  branches: [
    { id: "hep", name: "Hepatology" },
    { id: "neph", name: "Nephrology" },
    { id: "neuro", name: "Neurology" },
    { id: "git", name: "GIT" }
  ],
  videos: [
    {
      id: "cirrhosis",
      b: "hep",
      title: "Liver Cirrhosis",
      sub: "Explained simply",
      dur: "3:20",
      src: "video/cirrhosis-sample.mp4"
    },
    {
      id: "stroke",
      b: "neuro",
      title: "Stroke",
      sub: "Explained simply",
      dur: "12:58",
      src: "video/stroke.mp4"
    }
  ]
};
