FROM golang:1.23-alpine
# Compile the common packages once here, otherwise every run spends several seconds on them.
# The image is read-only when it runs, so Go's daily cache clean-up has to write its note in /tmp.
ENV CGO_ENABLED=0 GO111MODULE=off GOCACHE=/opt/gocache
RUN go build bufio bytes cmp container/heap container/list container/ring errors fmt io maps \
      math math/big math/bits math/rand os regexp slices sort strconv strings sync time \
      unicode unicode/utf8 \
    && ln -sf /tmp/go-cache-trim.txt /opt/gocache/trim.txt \
    && chmod -R a+rX /opt/gocache
WORKDIR /work
