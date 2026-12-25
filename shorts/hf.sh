set -e
A=/tmp/hf/laststand/assets
cp /tmp/s/1-last-stand-plate.mp4 $A/plate.mp4
ffmpeg -v error -y -i $A/plate.mp4 -vn -c:a copy $A/sound.m4a
ffmpeg -v error -y -i $A/plate.mp4 -an -vf "scale=108:192:force_original_aspect_ratio=increase,crop=108:192,gblur=8,eq=brightness=-0.16,scale=540:960" -crf 16 -preset veryfast -g 30 $A/bg.mp4
